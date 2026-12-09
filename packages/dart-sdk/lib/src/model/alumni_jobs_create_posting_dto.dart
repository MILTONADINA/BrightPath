//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_jobs_create_posting_dto.g.dart';

/// AlumniJobsCreatePostingDto
///
/// Properties:
/// * [intentId] - Client intent id (idempotency)
/// * [organizationId] - Leaf school (ADR-006)
/// * [title]
/// * [company]
/// * [description]
/// * [destinationUrl] - External https destination
/// * [audienceGraduationYears] - Graduation-year audience
/// * [audienceProgrammeIds] - Programme audience ids
/// * [expiresAt]
@BuiltValue()
abstract class AlumniJobsCreatePostingDto
    implements
        Built<AlumniJobsCreatePostingDto, AlumniJobsCreatePostingDtoBuilder> {
  /// Client intent id (idempotency)
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Leaf school (ADR-006)
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'title')
  String get title;

  @BuiltValueField(wireName: r'company')
  String get company;

  @BuiltValueField(wireName: r'description')
  String get description;

  /// External https destination
  @BuiltValueField(wireName: r'destination_url')
  String get destinationUrl;

  /// Graduation-year audience
  @BuiltValueField(wireName: r'audience_graduation_years')
  BuiltList<num> get audienceGraduationYears;

  /// Programme audience ids
  @BuiltValueField(wireName: r'audience_programme_ids')
  BuiltList<String> get audienceProgrammeIds;

  @BuiltValueField(wireName: r'expires_at')
  DateTime get expiresAt;

  AlumniJobsCreatePostingDto._();

  factory AlumniJobsCreatePostingDto([
    void updates(AlumniJobsCreatePostingDtoBuilder b),
  ]) = _$AlumniJobsCreatePostingDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniJobsCreatePostingDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniJobsCreatePostingDto> get serializer =>
      _$AlumniJobsCreatePostingDtoSerializer();
}

class _$AlumniJobsCreatePostingDtoSerializer
    implements PrimitiveSerializer<AlumniJobsCreatePostingDto> {
  @override
  final Iterable<Type> types = const [
    AlumniJobsCreatePostingDto,
    _$AlumniJobsCreatePostingDto,
  ];

  @override
  final String wireName = r'AlumniJobsCreatePostingDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniJobsCreatePostingDto object, {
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
    yield r'title';
    yield serializers.serialize(
      object.title,
      specifiedType: const FullType(String),
    );
    yield r'company';
    yield serializers.serialize(
      object.company,
      specifiedType: const FullType(String),
    );
    yield r'description';
    yield serializers.serialize(
      object.description,
      specifiedType: const FullType(String),
    );
    yield r'destination_url';
    yield serializers.serialize(
      object.destinationUrl,
      specifiedType: const FullType(String),
    );
    yield r'audience_graduation_years';
    yield serializers.serialize(
      object.audienceGraduationYears,
      specifiedType: const FullType(BuiltList, [FullType(num)]),
    );
    yield r'audience_programme_ids';
    yield serializers.serialize(
      object.audienceProgrammeIds,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'expires_at';
    yield serializers.serialize(
      object.expiresAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniJobsCreatePostingDto object, {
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
    required AlumniJobsCreatePostingDtoBuilder result,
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
        case r'title':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.title = valueDes;
          break;
        case r'company':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.company = valueDes;
          break;
        case r'description':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.description = valueDes;
          break;
        case r'destination_url':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.destinationUrl = valueDes;
          break;
        case r'audience_graduation_years':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [FullType(num)]),
                  )
                  as BuiltList<num>;
          result.audienceGraduationYears.replace(valueDes);
          break;
        case r'audience_programme_ids':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.audienceProgrammeIds.replace(valueDes);
          break;
        case r'expires_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.expiresAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniJobsCreatePostingDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniJobsCreatePostingDtoBuilder();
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
