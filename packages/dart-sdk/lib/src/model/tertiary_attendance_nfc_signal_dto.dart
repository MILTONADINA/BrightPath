//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_attendance_nfc_signal_dto.g.dart';

/// TertiaryAttendanceNfcSignalDto
///
/// Properties:
/// * [sequence] - Reader device sequence number
/// * [cardUid] - Card UID as read by the reader
/// * [claimedPrincipalId] - Principal the reader claims the card maps to; verified server-side
/// * [sessionId]
/// * [challengeId] - One-use session challenge the tap answered
@BuiltValue()
abstract class TertiaryAttendanceNfcSignalDto
    implements
        Built<
          TertiaryAttendanceNfcSignalDto,
          TertiaryAttendanceNfcSignalDtoBuilder
        > {
  /// Reader device sequence number
  @BuiltValueField(wireName: r'sequence')
  num get sequence;

  /// Card UID as read by the reader
  @BuiltValueField(wireName: r'card_uid')
  String get cardUid;

  /// Principal the reader claims the card maps to; verified server-side
  @BuiltValueField(wireName: r'claimed_principal_id')
  String get claimedPrincipalId;

  @BuiltValueField(wireName: r'session_id')
  String get sessionId;

  /// One-use session challenge the tap answered
  @BuiltValueField(wireName: r'challenge_id')
  String get challengeId;

  TertiaryAttendanceNfcSignalDto._();

  factory TertiaryAttendanceNfcSignalDto([
    void updates(TertiaryAttendanceNfcSignalDtoBuilder b),
  ]) = _$TertiaryAttendanceNfcSignalDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryAttendanceNfcSignalDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryAttendanceNfcSignalDto> get serializer =>
      _$TertiaryAttendanceNfcSignalDtoSerializer();
}

class _$TertiaryAttendanceNfcSignalDtoSerializer
    implements PrimitiveSerializer<TertiaryAttendanceNfcSignalDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryAttendanceNfcSignalDto,
    _$TertiaryAttendanceNfcSignalDto,
  ];

  @override
  final String wireName = r'TertiaryAttendanceNfcSignalDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryAttendanceNfcSignalDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'sequence';
    yield serializers.serialize(
      object.sequence,
      specifiedType: const FullType(num),
    );
    yield r'card_uid';
    yield serializers.serialize(
      object.cardUid,
      specifiedType: const FullType(String),
    );
    yield r'claimed_principal_id';
    yield serializers.serialize(
      object.claimedPrincipalId,
      specifiedType: const FullType(String),
    );
    yield r'session_id';
    yield serializers.serialize(
      object.sessionId,
      specifiedType: const FullType(String),
    );
    yield r'challenge_id';
    yield serializers.serialize(
      object.challengeId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryAttendanceNfcSignalDto object, {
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
    required TertiaryAttendanceNfcSignalDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'sequence':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.sequence = valueDes;
          break;
        case r'card_uid':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.cardUid = valueDes;
          break;
        case r'claimed_principal_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.claimedPrincipalId = valueDes;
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
        case r'challenge_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.challengeId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryAttendanceNfcSignalDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryAttendanceNfcSignalDtoBuilder();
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
