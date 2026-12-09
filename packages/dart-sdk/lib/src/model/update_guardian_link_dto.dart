//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_guardian_link_dto.g.dart';

/// UpdateGuardianLinkDto
///
/// Properties:
/// * [relationship] - Relationship to the student
/// * [isPrimaryContact] - Whether this guardian is the primary contact
/// * [isEmergencyContact] - Whether this guardian is an emergency contact
/// * [canPickup] - Whether this guardian can pick up the student
/// * [custodyRights] - Custody rights level
/// * [notes] - Additional notes
@BuiltValue()
abstract class UpdateGuardianLinkDto
    implements Built<UpdateGuardianLinkDto, UpdateGuardianLinkDtoBuilder> {
  /// Relationship to the student
  @BuiltValueField(wireName: r'relationship')
  UpdateGuardianLinkDtoRelationshipEnum? get relationship;
  // enum relationshipEnum {  mother,  father,  guardian,  grandmother,  grandfather,  aunt,  uncle,  sibling,  other,  };

  /// Whether this guardian is the primary contact
  @BuiltValueField(wireName: r'is_primary_contact')
  bool? get isPrimaryContact;

  /// Whether this guardian is an emergency contact
  @BuiltValueField(wireName: r'is_emergency_contact')
  bool? get isEmergencyContact;

  /// Whether this guardian can pick up the student
  @BuiltValueField(wireName: r'can_pickup')
  bool? get canPickup;

  /// Custody rights level
  @BuiltValueField(wireName: r'custody_rights')
  UpdateGuardianLinkDtoCustodyRightsEnum? get custodyRights;
  // enum custodyRightsEnum {  full,  partial,  none,  };

  /// Additional notes
  @BuiltValueField(wireName: r'notes')
  String? get notes;

  UpdateGuardianLinkDto._();

  factory UpdateGuardianLinkDto([
    void updates(UpdateGuardianLinkDtoBuilder b),
  ]) = _$UpdateGuardianLinkDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdateGuardianLinkDtoBuilder b) => b
    ..isPrimaryContact = false
    ..isEmergencyContact = true
    ..canPickup = true;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdateGuardianLinkDto> get serializer =>
      _$UpdateGuardianLinkDtoSerializer();
}

class _$UpdateGuardianLinkDtoSerializer
    implements PrimitiveSerializer<UpdateGuardianLinkDto> {
  @override
  final Iterable<Type> types = const [
    UpdateGuardianLinkDto,
    _$UpdateGuardianLinkDto,
  ];

  @override
  final String wireName = r'UpdateGuardianLinkDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdateGuardianLinkDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.relationship != null) {
      yield r'relationship';
      yield serializers.serialize(
        object.relationship,
        specifiedType: const FullType(UpdateGuardianLinkDtoRelationshipEnum),
      );
    }
    if (object.isPrimaryContact != null) {
      yield r'is_primary_contact';
      yield serializers.serialize(
        object.isPrimaryContact,
        specifiedType: const FullType(bool),
      );
    }
    if (object.isEmergencyContact != null) {
      yield r'is_emergency_contact';
      yield serializers.serialize(
        object.isEmergencyContact,
        specifiedType: const FullType(bool),
      );
    }
    if (object.canPickup != null) {
      yield r'can_pickup';
      yield serializers.serialize(
        object.canPickup,
        specifiedType: const FullType(bool),
      );
    }
    if (object.custodyRights != null) {
      yield r'custody_rights';
      yield serializers.serialize(
        object.custodyRights,
        specifiedType: const FullType(UpdateGuardianLinkDtoCustodyRightsEnum),
      );
    }
    if (object.notes != null) {
      yield r'notes';
      yield serializers.serialize(
        object.notes,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    UpdateGuardianLinkDto object, {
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
    required UpdateGuardianLinkDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'relationship':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      UpdateGuardianLinkDtoRelationshipEnum,
                    ),
                  )
                  as UpdateGuardianLinkDtoRelationshipEnum;
          result.relationship = valueDes;
          break;
        case r'is_primary_contact':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.isPrimaryContact = valueDes;
          break;
        case r'is_emergency_contact':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.isEmergencyContact = valueDes;
          break;
        case r'can_pickup':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.canPickup = valueDes;
          break;
        case r'custody_rights':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      UpdateGuardianLinkDtoCustodyRightsEnum,
                    ),
                  )
                  as UpdateGuardianLinkDtoCustodyRightsEnum;
          result.custodyRights = valueDes;
          break;
        case r'notes':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.notes = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UpdateGuardianLinkDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdateGuardianLinkDtoBuilder();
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

class UpdateGuardianLinkDtoRelationshipEnum extends EnumClass {
  /// Relationship to the student
  @BuiltValueEnumConst(wireName: r'mother')
  static const UpdateGuardianLinkDtoRelationshipEnum mother =
      _$updateGuardianLinkDtoRelationshipEnum_mother;

  /// Relationship to the student
  @BuiltValueEnumConst(wireName: r'father')
  static const UpdateGuardianLinkDtoRelationshipEnum father =
      _$updateGuardianLinkDtoRelationshipEnum_father;

  /// Relationship to the student
  @BuiltValueEnumConst(wireName: r'guardian')
  static const UpdateGuardianLinkDtoRelationshipEnum guardian =
      _$updateGuardianLinkDtoRelationshipEnum_guardian;

  /// Relationship to the student
  @BuiltValueEnumConst(wireName: r'grandmother')
  static const UpdateGuardianLinkDtoRelationshipEnum grandmother =
      _$updateGuardianLinkDtoRelationshipEnum_grandmother;

  /// Relationship to the student
  @BuiltValueEnumConst(wireName: r'grandfather')
  static const UpdateGuardianLinkDtoRelationshipEnum grandfather =
      _$updateGuardianLinkDtoRelationshipEnum_grandfather;

  /// Relationship to the student
  @BuiltValueEnumConst(wireName: r'aunt')
  static const UpdateGuardianLinkDtoRelationshipEnum aunt =
      _$updateGuardianLinkDtoRelationshipEnum_aunt;

  /// Relationship to the student
  @BuiltValueEnumConst(wireName: r'uncle')
  static const UpdateGuardianLinkDtoRelationshipEnum uncle =
      _$updateGuardianLinkDtoRelationshipEnum_uncle;

  /// Relationship to the student
  @BuiltValueEnumConst(wireName: r'sibling')
  static const UpdateGuardianLinkDtoRelationshipEnum sibling =
      _$updateGuardianLinkDtoRelationshipEnum_sibling;

  /// Relationship to the student
  @BuiltValueEnumConst(wireName: r'other')
  static const UpdateGuardianLinkDtoRelationshipEnum other =
      _$updateGuardianLinkDtoRelationshipEnum_other;

  static Serializer<UpdateGuardianLinkDtoRelationshipEnum> get serializer =>
      _$updateGuardianLinkDtoRelationshipEnumSerializer;

  const UpdateGuardianLinkDtoRelationshipEnum._(String name) : super(name);

  static BuiltSet<UpdateGuardianLinkDtoRelationshipEnum> get values =>
      _$updateGuardianLinkDtoRelationshipEnumValues;
  static UpdateGuardianLinkDtoRelationshipEnum valueOf(String name) =>
      _$updateGuardianLinkDtoRelationshipEnumValueOf(name);
}

class UpdateGuardianLinkDtoCustodyRightsEnum extends EnumClass {
  /// Custody rights level
  @BuiltValueEnumConst(wireName: r'full')
  static const UpdateGuardianLinkDtoCustodyRightsEnum full =
      _$updateGuardianLinkDtoCustodyRightsEnum_full;

  /// Custody rights level
  @BuiltValueEnumConst(wireName: r'partial')
  static const UpdateGuardianLinkDtoCustodyRightsEnum partial =
      _$updateGuardianLinkDtoCustodyRightsEnum_partial;

  /// Custody rights level
  @BuiltValueEnumConst(wireName: r'none')
  static const UpdateGuardianLinkDtoCustodyRightsEnum none =
      _$updateGuardianLinkDtoCustodyRightsEnum_none;

  static Serializer<UpdateGuardianLinkDtoCustodyRightsEnum> get serializer =>
      _$updateGuardianLinkDtoCustodyRightsEnumSerializer;

  const UpdateGuardianLinkDtoCustodyRightsEnum._(String name) : super(name);

  static BuiltSet<UpdateGuardianLinkDtoCustodyRightsEnum> get values =>
      _$updateGuardianLinkDtoCustodyRightsEnumValues;
  static UpdateGuardianLinkDtoCustodyRightsEnum valueOf(String name) =>
      _$updateGuardianLinkDtoCustodyRightsEnumValueOf(name);
}
