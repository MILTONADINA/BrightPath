//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'timetable_version_withdrawal_notice_dto.g.dart';

/// TimetableVersionWithdrawalNoticeDto
///
/// Properties:
/// * [effectiveAt]
/// * [noticeMessage]
@BuiltValue()
abstract class TimetableVersionWithdrawalNoticeDto
    implements
        Built<
          TimetableVersionWithdrawalNoticeDto,
          TimetableVersionWithdrawalNoticeDtoBuilder
        > {
  @BuiltValueField(wireName: r'effective_at')
  DateTime get effectiveAt;

  @BuiltValueField(wireName: r'notice_message')
  String? get noticeMessage;

  TimetableVersionWithdrawalNoticeDto._();

  factory TimetableVersionWithdrawalNoticeDto([
    void updates(TimetableVersionWithdrawalNoticeDtoBuilder b),
  ]) = _$TimetableVersionWithdrawalNoticeDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TimetableVersionWithdrawalNoticeDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TimetableVersionWithdrawalNoticeDto> get serializer =>
      _$TimetableVersionWithdrawalNoticeDtoSerializer();
}

class _$TimetableVersionWithdrawalNoticeDtoSerializer
    implements PrimitiveSerializer<TimetableVersionWithdrawalNoticeDto> {
  @override
  final Iterable<Type> types = const [
    TimetableVersionWithdrawalNoticeDto,
    _$TimetableVersionWithdrawalNoticeDto,
  ];

  @override
  final String wireName = r'TimetableVersionWithdrawalNoticeDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TimetableVersionWithdrawalNoticeDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'effective_at';
    yield serializers.serialize(
      object.effectiveAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'notice_message';
    yield object.noticeMessage == null
        ? null
        : serializers.serialize(
            object.noticeMessage,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    TimetableVersionWithdrawalNoticeDto object, {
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
    required TimetableVersionWithdrawalNoticeDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'effective_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.effectiveAt = valueDes;
          break;
        case r'notice_message':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.noticeMessage = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TimetableVersionWithdrawalNoticeDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TimetableVersionWithdrawalNoticeDtoBuilder();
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
