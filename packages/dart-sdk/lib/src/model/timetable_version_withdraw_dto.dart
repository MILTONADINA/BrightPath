//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'timetable_version_withdraw_dto.g.dart';

/// TimetableVersionWithdrawDto
///
/// Properties:
/// * [intentId]
/// * [baseVersion] - Publication pointer version the caller last observed
/// * [effectiveAt]
/// * [noticeMessage]
/// * [reason]
@BuiltValue()
abstract class TimetableVersionWithdrawDto
    implements
        Built<TimetableVersionWithdrawDto, TimetableVersionWithdrawDtoBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Publication pointer version the caller last observed
  @BuiltValueField(wireName: r'base_version')
  num get baseVersion;

  @BuiltValueField(wireName: r'effective_at')
  String get effectiveAt;

  @BuiltValueField(wireName: r'notice_message')
  String? get noticeMessage;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  TimetableVersionWithdrawDto._();

  factory TimetableVersionWithdrawDto([
    void updates(TimetableVersionWithdrawDtoBuilder b),
  ]) = _$TimetableVersionWithdrawDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TimetableVersionWithdrawDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TimetableVersionWithdrawDto> get serializer =>
      _$TimetableVersionWithdrawDtoSerializer();
}

class _$TimetableVersionWithdrawDtoSerializer
    implements PrimitiveSerializer<TimetableVersionWithdrawDto> {
  @override
  final Iterable<Type> types = const [
    TimetableVersionWithdrawDto,
    _$TimetableVersionWithdrawDto,
  ];

  @override
  final String wireName = r'TimetableVersionWithdrawDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TimetableVersionWithdrawDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'base_version';
    yield serializers.serialize(
      object.baseVersion,
      specifiedType: const FullType(num),
    );
    yield r'effective_at';
    yield serializers.serialize(
      object.effectiveAt,
      specifiedType: const FullType(String),
    );
    if (object.noticeMessage != null) {
      yield r'notice_message';
      yield serializers.serialize(
        object.noticeMessage,
        specifiedType: const FullType(String),
      );
    }
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TimetableVersionWithdrawDto object, {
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
    required TimetableVersionWithdrawDtoBuilder result,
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
        case r'base_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.baseVersion = valueDes;
          break;
        case r'effective_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.effectiveAt = valueDes;
          break;
        case r'notice_message':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.noticeMessage = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TimetableVersionWithdrawDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TimetableVersionWithdrawDtoBuilder();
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
