//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_profile_consent_visibility_revoke_dto.g.dart';

/// AlumniProfileConsentVisibilityRevokeDto
///
/// Properties:
/// * [intentId] - Client intent identifier for replay
/// * [expectedVersion] - Version the client last read (0 when none exists)
/// * [purpose]
/// * [audience]
@BuiltValue()
abstract class AlumniProfileConsentVisibilityRevokeDto
    implements
        Built<
          AlumniProfileConsentVisibilityRevokeDto,
          AlumniProfileConsentVisibilityRevokeDtoBuilder
        > {
  /// Client intent identifier for replay
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Version the client last read (0 when none exists)
  @BuiltValueField(wireName: r'expected_version')
  num get expectedVersion;

  @BuiltValueField(wireName: r'purpose')
  AlumniProfileConsentVisibilityRevokeDtoPurposeEnum get purpose;
  // enum purposeEnum {  DIRECTORY,  MENTORSHIP,  RECRUITMENT,  RESEARCH,  FUNDRAISING,  };

  @BuiltValueField(wireName: r'audience')
  AlumniProfileConsentVisibilityRevokeDtoAudienceEnum get audience;
  // enum audienceEnum {  SAME_SCHOOL_ALUMNI,  STAFF,  };

  AlumniProfileConsentVisibilityRevokeDto._();

  factory AlumniProfileConsentVisibilityRevokeDto([
    void updates(AlumniProfileConsentVisibilityRevokeDtoBuilder b),
  ]) = _$AlumniProfileConsentVisibilityRevokeDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniProfileConsentVisibilityRevokeDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniProfileConsentVisibilityRevokeDto> get serializer =>
      _$AlumniProfileConsentVisibilityRevokeDtoSerializer();
}

class _$AlumniProfileConsentVisibilityRevokeDtoSerializer
    implements PrimitiveSerializer<AlumniProfileConsentVisibilityRevokeDto> {
  @override
  final Iterable<Type> types = const [
    AlumniProfileConsentVisibilityRevokeDto,
    _$AlumniProfileConsentVisibilityRevokeDto,
  ];

  @override
  final String wireName = r'AlumniProfileConsentVisibilityRevokeDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniProfileConsentVisibilityRevokeDto object, {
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
    yield r'purpose';
    yield serializers.serialize(
      object.purpose,
      specifiedType: const FullType(
        AlumniProfileConsentVisibilityRevokeDtoPurposeEnum,
      ),
    );
    yield r'audience';
    yield serializers.serialize(
      object.audience,
      specifiedType: const FullType(
        AlumniProfileConsentVisibilityRevokeDtoAudienceEnum,
      ),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniProfileConsentVisibilityRevokeDto object, {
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
    required AlumniProfileConsentVisibilityRevokeDtoBuilder result,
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
        case r'expected_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.expectedVersion = valueDes;
          break;
        case r'purpose':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AlumniProfileConsentVisibilityRevokeDtoPurposeEnum,
                    ),
                  )
                  as AlumniProfileConsentVisibilityRevokeDtoPurposeEnum;
          result.purpose = valueDes;
          break;
        case r'audience':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AlumniProfileConsentVisibilityRevokeDtoAudienceEnum,
                    ),
                  )
                  as AlumniProfileConsentVisibilityRevokeDtoAudienceEnum;
          result.audience = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniProfileConsentVisibilityRevokeDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniProfileConsentVisibilityRevokeDtoBuilder();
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

class AlumniProfileConsentVisibilityRevokeDtoPurposeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'DIRECTORY')
  static const AlumniProfileConsentVisibilityRevokeDtoPurposeEnum DIRECTORY =
      _$alumniProfileConsentVisibilityRevokeDtoPurposeEnum_DIRECTORY;
  @BuiltValueEnumConst(wireName: r'MENTORSHIP')
  static const AlumniProfileConsentVisibilityRevokeDtoPurposeEnum MENTORSHIP =
      _$alumniProfileConsentVisibilityRevokeDtoPurposeEnum_MENTORSHIP;
  @BuiltValueEnumConst(wireName: r'RECRUITMENT')
  static const AlumniProfileConsentVisibilityRevokeDtoPurposeEnum RECRUITMENT =
      _$alumniProfileConsentVisibilityRevokeDtoPurposeEnum_RECRUITMENT;
  @BuiltValueEnumConst(wireName: r'RESEARCH')
  static const AlumniProfileConsentVisibilityRevokeDtoPurposeEnum RESEARCH =
      _$alumniProfileConsentVisibilityRevokeDtoPurposeEnum_RESEARCH;
  @BuiltValueEnumConst(wireName: r'FUNDRAISING')
  static const AlumniProfileConsentVisibilityRevokeDtoPurposeEnum FUNDRAISING =
      _$alumniProfileConsentVisibilityRevokeDtoPurposeEnum_FUNDRAISING;

  static Serializer<AlumniProfileConsentVisibilityRevokeDtoPurposeEnum>
  get serializer =>
      _$alumniProfileConsentVisibilityRevokeDtoPurposeEnumSerializer;

  const AlumniProfileConsentVisibilityRevokeDtoPurposeEnum._(String name)
    : super(name);

  static BuiltSet<AlumniProfileConsentVisibilityRevokeDtoPurposeEnum>
  get values => _$alumniProfileConsentVisibilityRevokeDtoPurposeEnumValues;
  static AlumniProfileConsentVisibilityRevokeDtoPurposeEnum valueOf(
    String name,
  ) => _$alumniProfileConsentVisibilityRevokeDtoPurposeEnumValueOf(name);
}

class AlumniProfileConsentVisibilityRevokeDtoAudienceEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'SAME_SCHOOL_ALUMNI')
  static const AlumniProfileConsentVisibilityRevokeDtoAudienceEnum
  SAME_SCHOOL_ALUMNI =
      _$alumniProfileConsentVisibilityRevokeDtoAudienceEnum_SAME_SCHOOL_ALUMNI;
  @BuiltValueEnumConst(wireName: r'STAFF')
  static const AlumniProfileConsentVisibilityRevokeDtoAudienceEnum STAFF =
      _$alumniProfileConsentVisibilityRevokeDtoAudienceEnum_STAFF;

  static Serializer<AlumniProfileConsentVisibilityRevokeDtoAudienceEnum>
  get serializer =>
      _$alumniProfileConsentVisibilityRevokeDtoAudienceEnumSerializer;

  const AlumniProfileConsentVisibilityRevokeDtoAudienceEnum._(String name)
    : super(name);

  static BuiltSet<AlumniProfileConsentVisibilityRevokeDtoAudienceEnum>
  get values => _$alumniProfileConsentVisibilityRevokeDtoAudienceEnumValues;
  static AlumniProfileConsentVisibilityRevokeDtoAudienceEnum valueOf(
    String name,
  ) => _$alumniProfileConsentVisibilityRevokeDtoAudienceEnumValueOf(name);
}
