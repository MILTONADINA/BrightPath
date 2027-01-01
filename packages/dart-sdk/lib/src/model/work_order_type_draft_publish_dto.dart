//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'work_order_type_draft_publish_dto.g.dart';

/// WorkOrderTypeDraftPublishDto
///
/// Properties:
/// * [intentId] - Client id of the publication
@BuiltValue()
abstract class WorkOrderTypeDraftPublishDto
    implements
        Built<WorkOrderTypeDraftPublishDto,
            WorkOrderTypeDraftPublishDtoBuilder> {
  /// Client id of the publication
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  WorkOrderTypeDraftPublishDto._();

  factory WorkOrderTypeDraftPublishDto(
          [void updates(WorkOrderTypeDraftPublishDtoBuilder b)]) =
      _$WorkOrderTypeDraftPublishDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(WorkOrderTypeDraftPublishDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<WorkOrderTypeDraftPublishDto> get serializer =>
      _$WorkOrderTypeDraftPublishDtoSerializer();
}

class _$WorkOrderTypeDraftPublishDtoSerializer
    implements PrimitiveSerializer<WorkOrderTypeDraftPublishDto> {
  @override
  final Iterable<Type> types = const [
    WorkOrderTypeDraftPublishDto,
    _$WorkOrderTypeDraftPublishDto
  ];

  @override
  final String wireName = r'WorkOrderTypeDraftPublishDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    WorkOrderTypeDraftPublishDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    WorkOrderTypeDraftPublishDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required WorkOrderTypeDraftPublishDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  WorkOrderTypeDraftPublishDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = WorkOrderTypeDraftPublishDtoBuilder();
    final serializedList = (serialized as Iterable<Object?>).toList();
    final unhandled = <Object?>[];
    _deserializeProperties(
      serializers,
      serialized,
      specifiedType: specifiedType,
      serializedList: serializedList,
      unhandled: unhandled,
      result: result,
    );
    return result.build();
  }
}
