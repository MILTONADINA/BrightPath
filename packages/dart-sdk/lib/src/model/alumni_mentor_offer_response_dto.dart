//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_mentor_offer_response_dto.g.dart';

/// AlumniMentorOfferResponseDto
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [organizationId]
/// * [alumniId]
/// * [mentorUserId]
/// * [expertise]
/// * [programme]
/// * [industry]
/// * [availability]
/// * [purposeGrantRef]
/// * [state]
/// * [version]
/// * [intentId]
/// * [createdAt]
/// * [updatedAt]
@BuiltValue()
abstract class AlumniMentorOfferResponseDto
    implements
        Built<
          AlumniMentorOfferResponseDto,
          AlumniMentorOfferResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'alumni_id')
  String get alumniId;

  @BuiltValueField(wireName: r'mentor_user_id')
  String get mentorUserId;

  @BuiltValueField(wireName: r'expertise')
  String get expertise;

  @BuiltValueField(wireName: r'programme')
  String? get programme;

  @BuiltValueField(wireName: r'industry')
  String? get industry;

  @BuiltValueField(wireName: r'availability')
  String get availability;

  @BuiltValueField(wireName: r'purpose_grant_ref')
  String get purposeGrantRef;

  @BuiltValueField(wireName: r'state')
  String get state;

  @BuiltValueField(wireName: r'version')
  int get version;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  @BuiltValueField(wireName: r'updated_at')
  DateTime get updatedAt;

  AlumniMentorOfferResponseDto._();

  factory AlumniMentorOfferResponseDto([
    void updates(AlumniMentorOfferResponseDtoBuilder b),
  ]) = _$AlumniMentorOfferResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniMentorOfferResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniMentorOfferResponseDto> get serializer =>
      _$AlumniMentorOfferResponseDtoSerializer();
}

class _$AlumniMentorOfferResponseDtoSerializer
    implements PrimitiveSerializer<AlumniMentorOfferResponseDto> {
  @override
  final Iterable<Type> types = const [
    AlumniMentorOfferResponseDto,
    _$AlumniMentorOfferResponseDto,
  ];

  @override
  final String wireName = r'AlumniMentorOfferResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniMentorOfferResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'tenant_id';
    yield serializers.serialize(
      object.tenantId,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'alumni_id';
    yield serializers.serialize(
      object.alumniId,
      specifiedType: const FullType(String),
    );
    yield r'mentor_user_id';
    yield serializers.serialize(
      object.mentorUserId,
      specifiedType: const FullType(String),
    );
    yield r'expertise';
    yield serializers.serialize(
      object.expertise,
      specifiedType: const FullType(String),
    );
    yield r'programme';
    yield object.programme == null
        ? null
        : serializers.serialize(
            object.programme,
            specifiedType: const FullType.nullable(String),
          );
    yield r'industry';
    yield object.industry == null
        ? null
        : serializers.serialize(
            object.industry,
            specifiedType: const FullType.nullable(String),
          );
    yield r'availability';
    yield serializers.serialize(
      object.availability,
      specifiedType: const FullType(String),
    );
    yield r'purpose_grant_ref';
    yield serializers.serialize(
      object.purposeGrantRef,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(int),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'updated_at';
    yield serializers.serialize(
      object.updatedAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniMentorOfferResponseDto object, {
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
    required AlumniMentorOfferResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'tenant_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tenantId = valueDes;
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
        case r'alumni_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.alumniId = valueDes;
          break;
        case r'mentor_user_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.mentorUserId = valueDes;
          break;
        case r'expertise':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.expertise = valueDes;
          break;
        case r'programme':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.programme = valueDes;
          break;
        case r'industry':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.industry = valueDes;
          break;
        case r'availability':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.availability = valueDes;
          break;
        case r'purpose_grant_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.purposeGrantRef = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.state = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.version = valueDes;
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.createdAt = valueDes;
          break;
        case r'updated_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.updatedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniMentorOfferResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniMentorOfferResponseDtoBuilder();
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
