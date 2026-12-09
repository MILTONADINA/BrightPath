//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_event_ops_invitation_dispatch_response_dto.g.dart';

/// AlumniEventOpsInvitationDispatchResponseDto
///
/// Properties:
/// * [publicationId]
/// * [eventId]
/// * [eventVersion]
/// * [queued] - Invitations still waiting for a later dispatch
/// * [dispatched] - Invitations the delivery adapter accepted
/// * [denied] - Invitations denied at dispatch (consent or audience no longer current)
/// * [failed] - Invitations whose delivery failed (never inferred sent)
/// * [denialCode] - Registered refusal code of the denied invitations; null when none is denied
@BuiltValue()
abstract class AlumniEventOpsInvitationDispatchResponseDto
    implements
        Built<
          AlumniEventOpsInvitationDispatchResponseDto,
          AlumniEventOpsInvitationDispatchResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'publication_id')
  String get publicationId;

  @BuiltValueField(wireName: r'event_id')
  String get eventId;

  @BuiltValueField(wireName: r'event_version')
  num get eventVersion;

  /// Invitations still waiting for a later dispatch
  @BuiltValueField(wireName: r'queued')
  num get queued;

  /// Invitations the delivery adapter accepted
  @BuiltValueField(wireName: r'dispatched')
  num get dispatched;

  /// Invitations denied at dispatch (consent or audience no longer current)
  @BuiltValueField(wireName: r'denied')
  num get denied;

  /// Invitations whose delivery failed (never inferred sent)
  @BuiltValueField(wireName: r'failed')
  num get failed;

  /// Registered refusal code of the denied invitations; null when none is denied
  @BuiltValueField(wireName: r'denial_code')
  AlumniEventOpsInvitationDispatchResponseDtoDenialCodeEnum? get denialCode;
  // enum denialCodeEnum {  ALUMNI.CONSENT.MISSING,  };

  AlumniEventOpsInvitationDispatchResponseDto._();

  factory AlumniEventOpsInvitationDispatchResponseDto([
    void updates(AlumniEventOpsInvitationDispatchResponseDtoBuilder b),
  ]) = _$AlumniEventOpsInvitationDispatchResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniEventOpsInvitationDispatchResponseDtoBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniEventOpsInvitationDispatchResponseDto>
  get serializer => _$AlumniEventOpsInvitationDispatchResponseDtoSerializer();
}

class _$AlumniEventOpsInvitationDispatchResponseDtoSerializer
    implements
        PrimitiveSerializer<AlumniEventOpsInvitationDispatchResponseDto> {
  @override
  final Iterable<Type> types = const [
    AlumniEventOpsInvitationDispatchResponseDto,
    _$AlumniEventOpsInvitationDispatchResponseDto,
  ];

  @override
  final String wireName = r'AlumniEventOpsInvitationDispatchResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniEventOpsInvitationDispatchResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'publication_id';
    yield serializers.serialize(
      object.publicationId,
      specifiedType: const FullType(String),
    );
    yield r'event_id';
    yield serializers.serialize(
      object.eventId,
      specifiedType: const FullType(String),
    );
    yield r'event_version';
    yield serializers.serialize(
      object.eventVersion,
      specifiedType: const FullType(num),
    );
    yield r'queued';
    yield serializers.serialize(
      object.queued,
      specifiedType: const FullType(num),
    );
    yield r'dispatched';
    yield serializers.serialize(
      object.dispatched,
      specifiedType: const FullType(num),
    );
    yield r'denied';
    yield serializers.serialize(
      object.denied,
      specifiedType: const FullType(num),
    );
    yield r'failed';
    yield serializers.serialize(
      object.failed,
      specifiedType: const FullType(num),
    );
    yield r'denial_code';
    yield object.denialCode == null
        ? null
        : serializers.serialize(
            object.denialCode,
            specifiedType: const FullType.nullable(
              AlumniEventOpsInvitationDispatchResponseDtoDenialCodeEnum,
            ),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniEventOpsInvitationDispatchResponseDto object, {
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
    required AlumniEventOpsInvitationDispatchResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'publication_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.publicationId = valueDes;
          break;
        case r'event_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.eventId = valueDes;
          break;
        case r'event_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.eventVersion = valueDes;
          break;
        case r'queued':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.queued = valueDes;
          break;
        case r'dispatched':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.dispatched = valueDes;
          break;
        case r'denied':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.denied = valueDes;
          break;
        case r'failed':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.failed = valueDes;
          break;
        case r'denial_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      AlumniEventOpsInvitationDispatchResponseDtoDenialCodeEnum,
                    ),
                  )
                  as AlumniEventOpsInvitationDispatchResponseDtoDenialCodeEnum?;
          if (valueDes == null) continue;
          result.denialCode = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniEventOpsInvitationDispatchResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniEventOpsInvitationDispatchResponseDtoBuilder();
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

class AlumniEventOpsInvitationDispatchResponseDtoDenialCodeEnum
    extends EnumClass {
  /// Registered refusal code of the denied invitations; null when none is denied
  @BuiltValueEnumConst(wireName: r'ALUMNI.CONSENT.MISSING')
  static const AlumniEventOpsInvitationDispatchResponseDtoDenialCodeEnum
  aLUMNIPeriodCONSENTPeriodMISSING =
      _$alumniEventOpsInvitationDispatchResponseDtoDenialCodeEnum_aLUMNIPeriodCONSENTPeriodMISSING;

  static Serializer<AlumniEventOpsInvitationDispatchResponseDtoDenialCodeEnum>
  get serializer =>
      _$alumniEventOpsInvitationDispatchResponseDtoDenialCodeEnumSerializer;

  const AlumniEventOpsInvitationDispatchResponseDtoDenialCodeEnum._(String name)
    : super(name);

  static BuiltSet<AlumniEventOpsInvitationDispatchResponseDtoDenialCodeEnum>
  get values =>
      _$alumniEventOpsInvitationDispatchResponseDtoDenialCodeEnumValues;
  static AlumniEventOpsInvitationDispatchResponseDtoDenialCodeEnum valueOf(
    String name,
  ) => _$alumniEventOpsInvitationDispatchResponseDtoDenialCodeEnumValueOf(name);
}
