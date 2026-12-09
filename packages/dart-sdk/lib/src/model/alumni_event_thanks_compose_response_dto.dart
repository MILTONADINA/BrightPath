//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_event_thanks_compose_response_dto.g.dart';

/// AlumniEventThanksComposeResponseDto
///
/// Properties:
/// * [id]
/// * [eventId]
/// * [contentRef] - Approved minimum-content template reference
/// * [channel] - Approved channel of the thank-you purpose
/// * [purposeApprovalId] - Purpose approval the content was composed under
/// * [createdAt]
@BuiltValue()
abstract class AlumniEventThanksComposeResponseDto
    implements
        Built<
          AlumniEventThanksComposeResponseDto,
          AlumniEventThanksComposeResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'event_id')
  String get eventId;

  /// Approved minimum-content template reference
  @BuiltValueField(wireName: r'content_ref')
  String get contentRef;

  /// Approved channel of the thank-you purpose
  @BuiltValueField(wireName: r'channel')
  String get channel;

  /// Purpose approval the content was composed under
  @BuiltValueField(wireName: r'purpose_approval_id')
  String get purposeApprovalId;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  AlumniEventThanksComposeResponseDto._();

  factory AlumniEventThanksComposeResponseDto([
    void updates(AlumniEventThanksComposeResponseDtoBuilder b),
  ]) = _$AlumniEventThanksComposeResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniEventThanksComposeResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniEventThanksComposeResponseDto> get serializer =>
      _$AlumniEventThanksComposeResponseDtoSerializer();
}

class _$AlumniEventThanksComposeResponseDtoSerializer
    implements PrimitiveSerializer<AlumniEventThanksComposeResponseDto> {
  @override
  final Iterable<Type> types = const [
    AlumniEventThanksComposeResponseDto,
    _$AlumniEventThanksComposeResponseDto,
  ];

  @override
  final String wireName = r'AlumniEventThanksComposeResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniEventThanksComposeResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'event_id';
    yield serializers.serialize(
      object.eventId,
      specifiedType: const FullType(String),
    );
    yield r'content_ref';
    yield serializers.serialize(
      object.contentRef,
      specifiedType: const FullType(String),
    );
    yield r'channel';
    yield serializers.serialize(
      object.channel,
      specifiedType: const FullType(String),
    );
    yield r'purpose_approval_id';
    yield serializers.serialize(
      object.purposeApprovalId,
      specifiedType: const FullType(String),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniEventThanksComposeResponseDto object, {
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
    required AlumniEventThanksComposeResponseDtoBuilder result,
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
        case r'event_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.eventId = valueDes;
          break;
        case r'content_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.contentRef = valueDes;
          break;
        case r'channel':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.channel = valueDes;
          break;
        case r'purpose_approval_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.purposeApprovalId = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniEventThanksComposeResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniEventThanksComposeResponseDtoBuilder();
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
