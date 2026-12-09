//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'placement_supervisor_assignment_dto.g.dart';

/// PlacementSupervisorAssignmentDto
///
/// Properties:
/// * [intentId]
/// * [kind] - staff: a login that may attest. external_contact: a recorded name only (no login in release 1); it can never attest
/// * [staffUserId] - Required for kind=staff
/// * [externalContactName] - Required for kind=external_contact
/// * [replacesAssignmentId] - The assignment being replaced. Required exactly when a current assignment exists; a stale value is refused with WORKFLOW.VERSION.STALE
/// * [reason]
@BuiltValue()
abstract class PlacementSupervisorAssignmentDto
    implements
        Built<
          PlacementSupervisorAssignmentDto,
          PlacementSupervisorAssignmentDtoBuilder
        > {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// staff: a login that may attest. external_contact: a recorded name only (no login in release 1); it can never attest
  @BuiltValueField(wireName: r'kind')
  PlacementSupervisorAssignmentDtoKindEnum get kind;
  // enum kindEnum {  staff,  external_contact,  };

  /// Required for kind=staff
  @BuiltValueField(wireName: r'staff_user_id')
  String? get staffUserId;

  /// Required for kind=external_contact
  @BuiltValueField(wireName: r'external_contact_name')
  String? get externalContactName;

  /// The assignment being replaced. Required exactly when a current assignment exists; a stale value is refused with WORKFLOW.VERSION.STALE
  @BuiltValueField(wireName: r'replaces_assignment_id')
  String? get replacesAssignmentId;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  PlacementSupervisorAssignmentDto._();

  factory PlacementSupervisorAssignmentDto([
    void updates(PlacementSupervisorAssignmentDtoBuilder b),
  ]) = _$PlacementSupervisorAssignmentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PlacementSupervisorAssignmentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PlacementSupervisorAssignmentDto> get serializer =>
      _$PlacementSupervisorAssignmentDtoSerializer();
}

class _$PlacementSupervisorAssignmentDtoSerializer
    implements PrimitiveSerializer<PlacementSupervisorAssignmentDto> {
  @override
  final Iterable<Type> types = const [
    PlacementSupervisorAssignmentDto,
    _$PlacementSupervisorAssignmentDto,
  ];

  @override
  final String wireName = r'PlacementSupervisorAssignmentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PlacementSupervisorAssignmentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(PlacementSupervisorAssignmentDtoKindEnum),
    );
    if (object.staffUserId != null) {
      yield r'staff_user_id';
      yield serializers.serialize(
        object.staffUserId,
        specifiedType: const FullType(String),
      );
    }
    if (object.externalContactName != null) {
      yield r'external_contact_name';
      yield serializers.serialize(
        object.externalContactName,
        specifiedType: const FullType(String),
      );
    }
    if (object.replacesAssignmentId != null) {
      yield r'replaces_assignment_id';
      yield serializers.serialize(
        object.replacesAssignmentId,
        specifiedType: const FullType(String),
      );
    }
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PlacementSupervisorAssignmentDto object, {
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
    required PlacementSupervisorAssignmentDtoBuilder result,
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
        case r'kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      PlacementSupervisorAssignmentDtoKindEnum,
                    ),
                  )
                  as PlacementSupervisorAssignmentDtoKindEnum;
          result.kind = valueDes;
          break;
        case r'staff_user_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.staffUserId = valueDes;
          break;
        case r'external_contact_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.externalContactName = valueDes;
          break;
        case r'replaces_assignment_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.replacesAssignmentId = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PlacementSupervisorAssignmentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PlacementSupervisorAssignmentDtoBuilder();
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

class PlacementSupervisorAssignmentDtoKindEnum extends EnumClass {
  /// staff: a login that may attest. external_contact: a recorded name only (no login in release 1); it can never attest
  @BuiltValueEnumConst(wireName: r'staff')
  static const PlacementSupervisorAssignmentDtoKindEnum staff =
      _$placementSupervisorAssignmentDtoKindEnum_staff;

  /// staff: a login that may attest. external_contact: a recorded name only (no login in release 1); it can never attest
  @BuiltValueEnumConst(wireName: r'external_contact')
  static const PlacementSupervisorAssignmentDtoKindEnum externalContact =
      _$placementSupervisorAssignmentDtoKindEnum_externalContact;

  static Serializer<PlacementSupervisorAssignmentDtoKindEnum> get serializer =>
      _$placementSupervisorAssignmentDtoKindEnumSerializer;

  const PlacementSupervisorAssignmentDtoKindEnum._(String name) : super(name);

  static BuiltSet<PlacementSupervisorAssignmentDtoKindEnum> get values =>
      _$placementSupervisorAssignmentDtoKindEnumValues;
  static PlacementSupervisorAssignmentDtoKindEnum valueOf(String name) =>
      _$placementSupervisorAssignmentDtoKindEnumValueOf(name);
}
