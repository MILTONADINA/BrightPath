//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'work_order_type_publish_dto.g.dart';

/// WorkOrderTypePublishDto
///
/// Properties:
/// * [id] - Client id; the intent_id
/// * [expectedVersion] - Latest version the caller saw
/// * [typeCode]
/// * [requiredEvidenceKinds]
@BuiltValue()
abstract class WorkOrderTypePublishDto
    implements Built<WorkOrderTypePublishDto, WorkOrderTypePublishDtoBuilder> {
  /// Client id; the intent_id
  @BuiltValueField(wireName: r'id')
  String get id;

  /// Latest version the caller saw
  @BuiltValueField(wireName: r'expected_version')
  num get expectedVersion;

  @BuiltValueField(wireName: r'type_code')
  String get typeCode;

  @BuiltValueField(wireName: r'required_evidence_kinds')
  BuiltList<String> get requiredEvidenceKinds;

  WorkOrderTypePublishDto._();

  factory WorkOrderTypePublishDto(
          [void updates(WorkOrderTypePublishDtoBuilder b)]) =
      _$WorkOrderTypePublishDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(WorkOrderTypePublishDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<WorkOrderTypePublishDto> get serializer =>
      _$WorkOrderTypePublishDtoSerializer();
}

class _$WorkOrderTypePublishDtoSerializer
    implements PrimitiveSerializer<WorkOrderTypePublishDto> {
  @override
  final Iterable<Type> types = const [
    WorkOrderTypePublishDto,
    _$WorkOrderTypePublishDto
  ];

  @override
  final String wireName = r'WorkOrderTypePublishDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    WorkOrderTypePublishDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'expected_version';
    yield serializers.serialize(
      object.expectedVersion,
      specifiedType: const FullType(num),
    );
    yield r'type_code';
    yield serializers.serialize(
      object.typeCode,
      specifiedType: const FullType(String),
    );
    yield r'required_evidence_kinds';
    yield serializers.serialize(
      object.requiredEvidenceKinds,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    WorkOrderTypePublishDto object, {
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
    required WorkOrderTypePublishDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.id = valueDes;
          break;
        case r'expected_version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.expectedVersion = valueDes;
          break;
        case r'type_code':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.typeCode = valueDes;
          break;
        case r'required_evidence_kinds':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [FullType(String)]),
          ) as BuiltList<String>;
          result.requiredEvidenceKinds.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  WorkOrderTypePublishDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = WorkOrderTypePublishDtoBuilder();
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
