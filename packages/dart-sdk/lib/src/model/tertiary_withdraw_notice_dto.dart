//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_withdraw_notice_dto.g.dart';

/// TertiaryWithdrawNoticeDto
///
/// Properties:
/// * [intentId]
/// * [reason]
@BuiltValue()
abstract class TertiaryWithdrawNoticeDto
    implements
        Built<TertiaryWithdrawNoticeDto, TertiaryWithdrawNoticeDtoBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  TertiaryWithdrawNoticeDto._();

  factory TertiaryWithdrawNoticeDto([
    void updates(TertiaryWithdrawNoticeDtoBuilder b),
  ]) = _$TertiaryWithdrawNoticeDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryWithdrawNoticeDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryWithdrawNoticeDto> get serializer =>
      _$TertiaryWithdrawNoticeDtoSerializer();
}

class _$TertiaryWithdrawNoticeDtoSerializer
    implements PrimitiveSerializer<TertiaryWithdrawNoticeDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryWithdrawNoticeDto,
    _$TertiaryWithdrawNoticeDto,
  ];

  @override
  final String wireName = r'TertiaryWithdrawNoticeDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryWithdrawNoticeDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryWithdrawNoticeDto object, {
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
    required TertiaryWithdrawNoticeDtoBuilder result,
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
  TertiaryWithdrawNoticeDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryWithdrawNoticeDtoBuilder();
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
