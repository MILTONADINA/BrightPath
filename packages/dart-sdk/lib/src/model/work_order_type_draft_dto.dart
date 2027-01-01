//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'work_order_type_draft_dto.g.dart';

/// WorkOrderTypeDraftDto
///
/// Properties:
/// * [intentId] - Client id of this write
/// * [expectedVersion] - Latest version the caller saw
/// * [typeCode]
/// * [requiredEvidenceKinds]
@BuiltValue()
abstract class WorkOrderTypeDraftDto
    implements Built<WorkOrderTypeDraftDto, WorkOrderTypeDraftDtoBuilder> {
  /// Client id of this write
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Latest version the caller saw
  @BuiltValueField(wireName: r'expected_version')
  num get expectedVersion;

  @BuiltValueField(wireName: r'type_code')
  String get typeCode;

  @BuiltValueField(wireName: r'required_evidence_kinds')
  BuiltList<String> get requiredEvidenceKinds;

  WorkOrderTypeDraftDto._();

  factory WorkOrderTypeDraftDto(
      [void updates(WorkOrderTypeDraftDtoBuilder b)]) = _$WorkOrderTypeDraftDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(WorkOrderTypeDraftDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<WorkOrderTypeDraftDto> get serializer =>
      _$WorkOrderTypeDraftDtoSerializer();
}

class _$WorkOrderTypeDraftDtoSerializer
    implements PrimitiveSerializer<WorkOrderTypeDraftDto> {
  @override
  final Iterable<Type> types = const [
    WorkOrderTypeDraftDto,
    _$WorkOrderTypeDraftDto
  ];

  @override
  final String wireName = r'WorkOrderTypeDraftDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    WorkOrderTypeDraftDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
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
    WorkOrderTypeDraftDto object, {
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
    required WorkOrderTypeDraftDtoBuilder result,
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
  WorkOrderTypeDraftDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = WorkOrderTypeDraftDtoBuilder();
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
