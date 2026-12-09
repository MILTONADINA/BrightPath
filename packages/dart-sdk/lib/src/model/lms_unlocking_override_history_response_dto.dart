//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/lms_unlocking_override_record_response_dto.dart';
import 'package:brightpath_api/src/model/lms_unlocking_override_cursor_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_unlocking_override_history_response_dto.g.dart';

/// LmsUnlockingOverrideHistoryResponseDto
///
/// Properties:
/// * [items]
/// * [nextCursor] - Cursor of the next page; null on the last page.
@BuiltValue()
abstract class LmsUnlockingOverrideHistoryResponseDto
    implements
        Built<
          LmsUnlockingOverrideHistoryResponseDto,
          LmsUnlockingOverrideHistoryResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'items')
  BuiltList<LmsUnlockingOverrideRecordResponseDto> get items;

  /// Cursor of the next page; null on the last page.
  @BuiltValueField(wireName: r'next_cursor')
  LmsUnlockingOverrideCursorResponseDto? get nextCursor;

  LmsUnlockingOverrideHistoryResponseDto._();

  factory LmsUnlockingOverrideHistoryResponseDto([
    void updates(LmsUnlockingOverrideHistoryResponseDtoBuilder b),
  ]) = _$LmsUnlockingOverrideHistoryResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsUnlockingOverrideHistoryResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsUnlockingOverrideHistoryResponseDto> get serializer =>
      _$LmsUnlockingOverrideHistoryResponseDtoSerializer();
}

class _$LmsUnlockingOverrideHistoryResponseDtoSerializer
    implements PrimitiveSerializer<LmsUnlockingOverrideHistoryResponseDto> {
  @override
  final Iterable<Type> types = const [
    LmsUnlockingOverrideHistoryResponseDto,
    _$LmsUnlockingOverrideHistoryResponseDto,
  ];

  @override
  final String wireName = r'LmsUnlockingOverrideHistoryResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsUnlockingOverrideHistoryResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(BuiltList, [
        FullType(LmsUnlockingOverrideRecordResponseDto),
      ]),
    );
    yield r'next_cursor';
    yield object.nextCursor == null
        ? null
        : serializers.serialize(
            object.nextCursor,
            specifiedType: const FullType.nullable(
              LmsUnlockingOverrideCursorResponseDto,
            ),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsUnlockingOverrideHistoryResponseDto object, {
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
    required LmsUnlockingOverrideHistoryResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'items':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(LmsUnlockingOverrideRecordResponseDto),
                    ]),
                  )
                  as BuiltList<LmsUnlockingOverrideRecordResponseDto>;
          result.items.replace(valueDes);
          break;
        case r'next_cursor':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      LmsUnlockingOverrideCursorResponseDto,
                    ),
                  )
                  as LmsUnlockingOverrideCursorResponseDto?;
          if (valueDes == null) continue;
          result.nextCursor.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsUnlockingOverrideHistoryResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsUnlockingOverrideHistoryResponseDtoBuilder();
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
