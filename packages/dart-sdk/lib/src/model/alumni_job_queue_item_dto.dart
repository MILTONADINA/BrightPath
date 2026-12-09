//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/alumni_job_queue_destination_dto.dart';
import 'package:brightpath_api/src/model/alumni_job_queue_decision_dto.dart';
import 'package:brightpath_api/src/model/alumni_job_queue_audience_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_job_queue_item_dto.g.dart';

/// AlumniJobQueueItemDto
///
/// Properties:
/// * [id]
/// * [organizationId]
/// * [title]
/// * [company]
/// * [description]
/// * [posterVerified] - Poster verification status
/// * [isOwnPosting] - True when the moderator posted it (self-moderation is refused)
/// * [destination]
/// * [audience]
/// * [expiresAt]
/// * [moderationState] - PENDING or APPROVED
/// * [version] - Version for the compare-and-set decision
/// * [latestDecision]
/// * [reportCount] - Number of append-only abuse reports
@BuiltValue()
abstract class AlumniJobQueueItemDto
    implements Built<AlumniJobQueueItemDto, AlumniJobQueueItemDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'title')
  String get title;

  @BuiltValueField(wireName: r'company')
  String get company;

  @BuiltValueField(wireName: r'description')
  String get description;

  /// Poster verification status
  @BuiltValueField(wireName: r'poster_verified')
  bool get posterVerified;

  /// True when the moderator posted it (self-moderation is refused)
  @BuiltValueField(wireName: r'is_own_posting')
  bool get isOwnPosting;

  @BuiltValueField(wireName: r'destination')
  AlumniJobQueueDestinationDto get destination;

  @BuiltValueField(wireName: r'audience')
  AlumniJobQueueAudienceDto get audience;

  @BuiltValueField(wireName: r'expires_at')
  DateTime get expiresAt;

  /// PENDING or APPROVED
  @BuiltValueField(wireName: r'moderation_state')
  String get moderationState;

  /// Version for the compare-and-set decision
  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'latest_decision')
  AlumniJobQueueDecisionDto? get latestDecision;

  /// Number of append-only abuse reports
  @BuiltValueField(wireName: r'report_count')
  num get reportCount;

  AlumniJobQueueItemDto._();

  factory AlumniJobQueueItemDto([
    void updates(AlumniJobQueueItemDtoBuilder b),
  ]) = _$AlumniJobQueueItemDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniJobQueueItemDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniJobQueueItemDto> get serializer =>
      _$AlumniJobQueueItemDtoSerializer();
}

class _$AlumniJobQueueItemDtoSerializer
    implements PrimitiveSerializer<AlumniJobQueueItemDto> {
  @override
  final Iterable<Type> types = const [
    AlumniJobQueueItemDto,
    _$AlumniJobQueueItemDto,
  ];

  @override
  final String wireName = r'AlumniJobQueueItemDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniJobQueueItemDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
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
    yield r'poster_verified';
    yield serializers.serialize(
      object.posterVerified,
      specifiedType: const FullType(bool),
    );
    yield r'is_own_posting';
    yield serializers.serialize(
      object.isOwnPosting,
      specifiedType: const FullType(bool),
    );
    yield r'destination';
    yield serializers.serialize(
      object.destination,
      specifiedType: const FullType(AlumniJobQueueDestinationDto),
    );
    yield r'audience';
    yield serializers.serialize(
      object.audience,
      specifiedType: const FullType(AlumniJobQueueAudienceDto),
    );
    yield r'expires_at';
    yield serializers.serialize(
      object.expiresAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'moderation_state';
    yield serializers.serialize(
      object.moderationState,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    yield r'latest_decision';
    yield object.latestDecision == null
        ? null
        : serializers.serialize(
            object.latestDecision,
            specifiedType: const FullType.nullable(AlumniJobQueueDecisionDto),
          );
    yield r'report_count';
    yield serializers.serialize(
      object.reportCount,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniJobQueueItemDto object, {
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
    required AlumniJobQueueItemDtoBuilder result,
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
        case r'poster_verified':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.posterVerified = valueDes;
          break;
        case r'is_own_posting':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.isOwnPosting = valueDes;
          break;
        case r'destination':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(AlumniJobQueueDestinationDto),
                  )
                  as AlumniJobQueueDestinationDto;
          result.destination.replace(valueDes);
          break;
        case r'audience':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(AlumniJobQueueAudienceDto),
                  )
                  as AlumniJobQueueAudienceDto;
          result.audience.replace(valueDes);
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
        case r'moderation_state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.moderationState = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.version = valueDes;
          break;
        case r'latest_decision':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      AlumniJobQueueDecisionDto,
                    ),
                  )
                  as AlumniJobQueueDecisionDto?;
          if (valueDes == null) continue;
          result.latestDecision.replace(valueDes);
          break;
        case r'report_count':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.reportCount = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniJobQueueItemDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniJobQueueItemDtoBuilder();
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
