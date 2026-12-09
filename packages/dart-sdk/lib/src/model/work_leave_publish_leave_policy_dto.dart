//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/work_leave_leave_type_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'work_leave_publish_leave_policy_dto.g.dart';

/// WorkLeavePublishLeavePolicyDto
///
/// Properties:
/// * [intentId]
/// * [organizationId]
/// * [effectiveFrom]
/// * [sourceRef] - Reference to the school-signed policy document
/// * [leaveTypes]
@BuiltValue()
abstract class WorkLeavePublishLeavePolicyDto
    implements
        Built<
          WorkLeavePublishLeavePolicyDto,
          WorkLeavePublishLeavePolicyDtoBuilder
        > {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'effective_from')
  String get effectiveFrom;

  /// Reference to the school-signed policy document
  @BuiltValueField(wireName: r'source_ref')
  String get sourceRef;

  @BuiltValueField(wireName: r'leave_types')
  BuiltList<WorkLeaveLeaveTypeDto> get leaveTypes;

  WorkLeavePublishLeavePolicyDto._();

  factory WorkLeavePublishLeavePolicyDto([
    void updates(WorkLeavePublishLeavePolicyDtoBuilder b),
  ]) = _$WorkLeavePublishLeavePolicyDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(WorkLeavePublishLeavePolicyDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<WorkLeavePublishLeavePolicyDto> get serializer =>
      _$WorkLeavePublishLeavePolicyDtoSerializer();
}

class _$WorkLeavePublishLeavePolicyDtoSerializer
    implements PrimitiveSerializer<WorkLeavePublishLeavePolicyDto> {
  @override
  final Iterable<Type> types = const [
    WorkLeavePublishLeavePolicyDto,
    _$WorkLeavePublishLeavePolicyDto,
  ];

  @override
  final String wireName = r'WorkLeavePublishLeavePolicyDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    WorkLeavePublishLeavePolicyDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'effective_from';
    yield serializers.serialize(
      object.effectiveFrom,
      specifiedType: const FullType(String),
    );
    yield r'source_ref';
    yield serializers.serialize(
      object.sourceRef,
      specifiedType: const FullType(String),
    );
    yield r'leave_types';
    yield serializers.serialize(
      object.leaveTypes,
      specifiedType: const FullType(BuiltList, [
        FullType(WorkLeaveLeaveTypeDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    WorkLeavePublishLeavePolicyDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(
      serializers,
      object,
      specifiedType: specifiedType,
    ).toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required WorkLeavePublishLeavePolicyDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'effective_from':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.effectiveFrom = valueDes;
          break;
        case r'source_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.sourceRef = valueDes;
          break;
        case r'leave_types':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(WorkLeaveLeaveTypeDto),
                    ]),
                  )
                  as BuiltList<WorkLeaveLeaveTypeDto>;
          result.leaveTypes.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  WorkLeavePublishLeavePolicyDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = WorkLeavePublishLeavePolicyDtoBuilder();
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
