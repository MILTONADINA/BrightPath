//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/replace_timetable_entry_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'replace_timetable_entries_dto.g.dart';

/// ReplaceTimetableEntriesDto
///
/// Properties:
/// * [entries] - Complete desired entry set. An empty array intentionally clears the timetable.
@BuiltValue()
abstract class ReplaceTimetableEntriesDto
    implements
        Built<ReplaceTimetableEntriesDto, ReplaceTimetableEntriesDtoBuilder> {
  /// Complete desired entry set. An empty array intentionally clears the timetable.
  @BuiltValueField(wireName: r'entries')
  BuiltList<ReplaceTimetableEntryDto> get entries;

  ReplaceTimetableEntriesDto._();

  factory ReplaceTimetableEntriesDto([
    void updates(ReplaceTimetableEntriesDtoBuilder b),
  ]) = _$ReplaceTimetableEntriesDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ReplaceTimetableEntriesDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ReplaceTimetableEntriesDto> get serializer =>
      _$ReplaceTimetableEntriesDtoSerializer();
}

class _$ReplaceTimetableEntriesDtoSerializer
    implements PrimitiveSerializer<ReplaceTimetableEntriesDto> {
  @override
  final Iterable<Type> types = const [
    ReplaceTimetableEntriesDto,
    _$ReplaceTimetableEntriesDto,
  ];

  @override
  final String wireName = r'ReplaceTimetableEntriesDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ReplaceTimetableEntriesDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'entries';
    yield serializers.serialize(
      object.entries,
      specifiedType: const FullType(BuiltList, [
        FullType(ReplaceTimetableEntryDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ReplaceTimetableEntriesDto object, {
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
    required ReplaceTimetableEntriesDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'entries':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(ReplaceTimetableEntryDto),
                    ]),
                  )
                  as BuiltList<ReplaceTimetableEntryDto>;
          result.entries.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ReplaceTimetableEntriesDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ReplaceTimetableEntriesDtoBuilder();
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
