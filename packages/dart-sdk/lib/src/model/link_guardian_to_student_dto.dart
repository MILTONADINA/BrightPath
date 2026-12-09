//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'link_guardian_to_student_dto.g.dart';

/// LinkGuardianToStudentDto
///
/// Properties:
/// * [tenantId] - Tenant UUID. Server-derived from the authenticated JWT — the controller always overwrites this from req.user.tenant_id, so the client may (and should) omit it.
/// * [studentId] - Student UUID to link
/// * [guardianId] - Guardian UUID to link
/// * [relationship] - Relationship to the student
/// * [isPrimaryContact] - Whether this guardian is the primary contact
/// * [isEmergencyContact] - Whether this guardian is an emergency contact
/// * [canPickup] - Whether this guardian can pick up the student
/// * [custodyRights] - Custody rights level
/// * [notes] - Additional notes
@BuiltValue()
abstract class LinkGuardianToStudentDto
    implements
        Built<LinkGuardianToStudentDto, LinkGuardianToStudentDtoBuilder> {
  /// Tenant UUID. Server-derived from the authenticated JWT — the controller always overwrites this from req.user.tenant_id, so the client may (and should) omit it.
  @BuiltValueField(wireName: r'tenant_id')
  String? get tenantId;

  /// Student UUID to link
  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  /// Guardian UUID to link
  @BuiltValueField(wireName: r'guardian_id')
  String get guardianId;

  /// Relationship to the student
  @BuiltValueField(wireName: r'relationship')
  LinkGuardianToStudentDtoRelationshipEnum get relationship;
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
  LinkGuardianToStudentDtoCustodyRightsEnum? get custodyRights;
  // enum custodyRightsEnum {  full,  partial,  none,  };

  /// Additional notes
  @BuiltValueField(wireName: r'notes')
  String? get notes;

  LinkGuardianToStudentDto._();

  factory LinkGuardianToStudentDto([
    void updates(LinkGuardianToStudentDtoBuilder b),
  ]) = _$LinkGuardianToStudentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LinkGuardianToStudentDtoBuilder b) => b
    ..isPrimaryContact = false
    ..isEmergencyContact = true
    ..canPickup = true;

  @BuiltValueSerializer(custom: true)
  static Serializer<LinkGuardianToStudentDto> get serializer =>
      _$LinkGuardianToStudentDtoSerializer();
}

class _$LinkGuardianToStudentDtoSerializer
    implements PrimitiveSerializer<LinkGuardianToStudentDto> {
  @override
  final Iterable<Type> types = const [
    LinkGuardianToStudentDto,
    _$LinkGuardianToStudentDto,
  ];

  @override
  final String wireName = r'LinkGuardianToStudentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LinkGuardianToStudentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.tenantId != null) {
      yield r'tenant_id';
      yield serializers.serialize(
        object.tenantId,
        specifiedType: const FullType(String),
      );
    }
    yield r'student_id';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    yield r'guardian_id';
    yield serializers.serialize(
      object.guardianId,
      specifiedType: const FullType(String),
    );
    yield r'relationship';
    yield serializers.serialize(
      object.relationship,
      specifiedType: const FullType(LinkGuardianToStudentDtoRelationshipEnum),
    );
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
        specifiedType: const FullType(
          LinkGuardianToStudentDtoCustodyRightsEnum,
        ),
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
    LinkGuardianToStudentDto object, {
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
    required LinkGuardianToStudentDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'tenant_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tenantId = valueDes;
          break;
        case r'student_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.studentId = valueDes;
          break;
        case r'guardian_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.guardianId = valueDes;
          break;
        case r'relationship':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LinkGuardianToStudentDtoRelationshipEnum,
                    ),
                  )
                  as LinkGuardianToStudentDtoRelationshipEnum;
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
                      LinkGuardianToStudentDtoCustodyRightsEnum,
                    ),
                  )
                  as LinkGuardianToStudentDtoCustodyRightsEnum;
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
  LinkGuardianToStudentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LinkGuardianToStudentDtoBuilder();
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

class LinkGuardianToStudentDtoRelationshipEnum extends EnumClass {
  /// Relationship to the student
  @BuiltValueEnumConst(wireName: r'mother')
  static const LinkGuardianToStudentDtoRelationshipEnum mother =
      _$linkGuardianToStudentDtoRelationshipEnum_mother;

  /// Relationship to the student
  @BuiltValueEnumConst(wireName: r'father')
  static const LinkGuardianToStudentDtoRelationshipEnum father =
      _$linkGuardianToStudentDtoRelationshipEnum_father;

  /// Relationship to the student
  @BuiltValueEnumConst(wireName: r'guardian')
  static const LinkGuardianToStudentDtoRelationshipEnum guardian =
      _$linkGuardianToStudentDtoRelationshipEnum_guardian;

  /// Relationship to the student
  @BuiltValueEnumConst(wireName: r'grandmother')
  static const LinkGuardianToStudentDtoRelationshipEnum grandmother =
      _$linkGuardianToStudentDtoRelationshipEnum_grandmother;

  /// Relationship to the student
  @BuiltValueEnumConst(wireName: r'grandfather')
  static const LinkGuardianToStudentDtoRelationshipEnum grandfather =
      _$linkGuardianToStudentDtoRelationshipEnum_grandfather;

  /// Relationship to the student
  @BuiltValueEnumConst(wireName: r'aunt')
  static const LinkGuardianToStudentDtoRelationshipEnum aunt =
      _$linkGuardianToStudentDtoRelationshipEnum_aunt;

  /// Relationship to the student
  @BuiltValueEnumConst(wireName: r'uncle')
  static const LinkGuardianToStudentDtoRelationshipEnum uncle =
      _$linkGuardianToStudentDtoRelationshipEnum_uncle;

  /// Relationship to the student
  @BuiltValueEnumConst(wireName: r'sibling')
  static const LinkGuardianToStudentDtoRelationshipEnum sibling =
      _$linkGuardianToStudentDtoRelationshipEnum_sibling;

  /// Relationship to the student
  @BuiltValueEnumConst(wireName: r'other')
  static const LinkGuardianToStudentDtoRelationshipEnum other =
      _$linkGuardianToStudentDtoRelationshipEnum_other;

  static Serializer<LinkGuardianToStudentDtoRelationshipEnum> get serializer =>
      _$linkGuardianToStudentDtoRelationshipEnumSerializer;

  const LinkGuardianToStudentDtoRelationshipEnum._(String name) : super(name);

  static BuiltSet<LinkGuardianToStudentDtoRelationshipEnum> get values =>
      _$linkGuardianToStudentDtoRelationshipEnumValues;
  static LinkGuardianToStudentDtoRelationshipEnum valueOf(String name) =>
      _$linkGuardianToStudentDtoRelationshipEnumValueOf(name);
}

class LinkGuardianToStudentDtoCustodyRightsEnum extends EnumClass {
  /// Custody rights level
  @BuiltValueEnumConst(wireName: r'full')
  static const LinkGuardianToStudentDtoCustodyRightsEnum full =
      _$linkGuardianToStudentDtoCustodyRightsEnum_full;

  /// Custody rights level
  @BuiltValueEnumConst(wireName: r'partial')
  static const LinkGuardianToStudentDtoCustodyRightsEnum partial =
      _$linkGuardianToStudentDtoCustodyRightsEnum_partial;

  /// Custody rights level
  @BuiltValueEnumConst(wireName: r'none')
  static const LinkGuardianToStudentDtoCustodyRightsEnum none =
      _$linkGuardianToStudentDtoCustodyRightsEnum_none;

  static Serializer<LinkGuardianToStudentDtoCustodyRightsEnum> get serializer =>
      _$linkGuardianToStudentDtoCustodyRightsEnumSerializer;

  const LinkGuardianToStudentDtoCustodyRightsEnum._(String name) : super(name);

  static BuiltSet<LinkGuardianToStudentDtoCustodyRightsEnum> get values =>
      _$linkGuardianToStudentDtoCustodyRightsEnumValues;
  static LinkGuardianToStudentDtoCustodyRightsEnum valueOf(String name) =>
      _$linkGuardianToStudentDtoCustodyRightsEnumValueOf(name);
}
