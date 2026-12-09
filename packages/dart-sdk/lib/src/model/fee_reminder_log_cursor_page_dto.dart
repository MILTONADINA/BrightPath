//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/fee_reminder_log_cursor_item_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/finance_cursor_page_meta_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'fee_reminder_log_cursor_page_dto.g.dart';

/// FeeReminderLogCursorPageDto
///
/// Properties:
/// * [data]
/// * [meta]
@BuiltValue()
abstract class FeeReminderLogCursorPageDto
    implements
        Built<FeeReminderLogCursorPageDto, FeeReminderLogCursorPageDtoBuilder> {
  @BuiltValueField(wireName: r'data')
  BuiltList<FeeReminderLogCursorItemDto> get data;

  @BuiltValueField(wireName: r'meta')
  FinanceCursorPageMetaDto get meta;

  FeeReminderLogCursorPageDto._();

  factory FeeReminderLogCursorPageDto([
    void updates(FeeReminderLogCursorPageDtoBuilder b),
  ]) = _$FeeReminderLogCursorPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FeeReminderLogCursorPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FeeReminderLogCursorPageDto> get serializer =>
      _$FeeReminderLogCursorPageDtoSerializer();
}

class _$FeeReminderLogCursorPageDtoSerializer
    implements PrimitiveSerializer<FeeReminderLogCursorPageDto> {
  @override
  final Iterable<Type> types = const [
    FeeReminderLogCursorPageDto,
    _$FeeReminderLogCursorPageDto,
  ];

  @override
  final String wireName = r'FeeReminderLogCursorPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FeeReminderLogCursorPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(FeeReminderLogCursorItemDto),
      ]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(FinanceCursorPageMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    FeeReminderLogCursorPageDto object, {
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
    required FeeReminderLogCursorPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'data':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(FeeReminderLogCursorItemDto),
                    ]),
                  )
                  as BuiltList<FeeReminderLogCursorItemDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(FinanceCursorPageMetaDto),
                  )
                  as FinanceCursorPageMetaDto;
          result.meta.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  FeeReminderLogCursorPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FeeReminderLogCursorPageDtoBuilder();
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
