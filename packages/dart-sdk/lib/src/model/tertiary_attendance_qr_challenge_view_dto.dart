//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_attendance_qr_challenge_view_dto.g.dart';

/// TertiaryAttendanceQrChallengeViewDto
///
/// Properties:
/// * [challengeId]
/// * [sessionId]
/// * [offeringId]
/// * [expiresAt] - Server-set expiry instant; the challenge is one-use per learner
@BuiltValue()
abstract class TertiaryAttendanceQrChallengeViewDto
    implements
        Built<
          TertiaryAttendanceQrChallengeViewDto,
          TertiaryAttendanceQrChallengeViewDtoBuilder
        > {
  @BuiltValueField(wireName: r'challenge_id')
  String get challengeId;

  @BuiltValueField(wireName: r'session_id')
  String get sessionId;

  @BuiltValueField(wireName: r'offering_id')
  String get offeringId;

  /// Server-set expiry instant; the challenge is one-use per learner
  @BuiltValueField(wireName: r'expires_at')
  DateTime get expiresAt;

  TertiaryAttendanceQrChallengeViewDto._();

  factory TertiaryAttendanceQrChallengeViewDto([
    void updates(TertiaryAttendanceQrChallengeViewDtoBuilder b),
  ]) = _$TertiaryAttendanceQrChallengeViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryAttendanceQrChallengeViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryAttendanceQrChallengeViewDto> get serializer =>
      _$TertiaryAttendanceQrChallengeViewDtoSerializer();
}

class _$TertiaryAttendanceQrChallengeViewDtoSerializer
    implements PrimitiveSerializer<TertiaryAttendanceQrChallengeViewDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryAttendanceQrChallengeViewDto,
    _$TertiaryAttendanceQrChallengeViewDto,
  ];

  @override
  final String wireName = r'TertiaryAttendanceQrChallengeViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryAttendanceQrChallengeViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'challenge_id';
    yield serializers.serialize(
      object.challengeId,
      specifiedType: const FullType(String),
    );
    yield r'session_id';
    yield serializers.serialize(
      object.sessionId,
      specifiedType: const FullType(String),
    );
    yield r'offering_id';
    yield serializers.serialize(
      object.offeringId,
      specifiedType: const FullType(String),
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
    TertiaryAttendanceQrChallengeViewDto object, {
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
    required TertiaryAttendanceQrChallengeViewDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'challenge_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.challengeId = valueDes;
          break;
        case r'session_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.sessionId = valueDes;
          break;
        case r'offering_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.offeringId = valueDes;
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
  TertiaryAttendanceQrChallengeViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryAttendanceQrChallengeViewDtoBuilder();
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
