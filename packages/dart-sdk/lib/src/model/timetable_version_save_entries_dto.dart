//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/timetable_version_slot_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'timetable_version_save_entries_dto.g.dart';

/// TimetableVersionSaveEntriesDto
///
/// Properties:
/// * [intentId]
/// * [baseRevision] - Draft revision the editor last saw
/// * [mode]
/// * [slots] - At most 500 slots per request
@BuiltValue()
abstract class TimetableVersionSaveEntriesDto
    implements
        Built<
          TimetableVersionSaveEntriesDto,
          TimetableVersionSaveEntriesDtoBuilder
        > {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Draft revision the editor last saw
  @BuiltValueField(wireName: r'base_revision')
  num get baseRevision;

  @BuiltValueField(wireName: r'mode')
  TimetableVersionSaveEntriesDtoModeEnum get mode;
  // enum modeEnum {  replace,  append,  };

  /// At most 500 slots per request
  @BuiltValueField(wireName: r'slots')
  BuiltList<TimetableVersionSlotDto> get slots;

  TimetableVersionSaveEntriesDto._();

  factory TimetableVersionSaveEntriesDto([
    void updates(TimetableVersionSaveEntriesDtoBuilder b),
  ]) = _$TimetableVersionSaveEntriesDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TimetableVersionSaveEntriesDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TimetableVersionSaveEntriesDto> get serializer =>
      _$TimetableVersionSaveEntriesDtoSerializer();
}

class _$TimetableVersionSaveEntriesDtoSerializer
    implements PrimitiveSerializer<TimetableVersionSaveEntriesDto> {
  @override
  final Iterable<Type> types = const [
    TimetableVersionSaveEntriesDto,
    _$TimetableVersionSaveEntriesDto,
  ];

  @override
  final String wireName = r'TimetableVersionSaveEntriesDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TimetableVersionSaveEntriesDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'base_revision';
    yield serializers.serialize(
      object.baseRevision,
      specifiedType: const FullType(num),
    );
    yield r'mode';
    yield serializers.serialize(
      object.mode,
      specifiedType: const FullType(TimetableVersionSaveEntriesDtoModeEnum),
    );
    yield r'slots';
    yield serializers.serialize(
      object.slots,
      specifiedType: const FullType(BuiltList, [
        FullType(TimetableVersionSlotDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TimetableVersionSaveEntriesDto object, {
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
    required TimetableVersionSaveEntriesDtoBuilder result,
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
        case r'base_revision':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.baseRevision = valueDes;
          break;
        case r'mode':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TimetableVersionSaveEntriesDtoModeEnum,
                    ),
                  )
                  as TimetableVersionSaveEntriesDtoModeEnum;
          result.mode = valueDes;
          break;
        case r'slots':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(TimetableVersionSlotDto),
                    ]),
                  )
                  as BuiltList<TimetableVersionSlotDto>;
          result.slots.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TimetableVersionSaveEntriesDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TimetableVersionSaveEntriesDtoBuilder();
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

class TimetableVersionSaveEntriesDtoModeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'replace')
  static const TimetableVersionSaveEntriesDtoModeEnum replace =
      _$timetableVersionSaveEntriesDtoModeEnum_replace;
  @BuiltValueEnumConst(wireName: r'append')
  static const TimetableVersionSaveEntriesDtoModeEnum append =
      _$timetableVersionSaveEntriesDtoModeEnum_append;

  static Serializer<TimetableVersionSaveEntriesDtoModeEnum> get serializer =>
      _$timetableVersionSaveEntriesDtoModeEnumSerializer;

  const TimetableVersionSaveEntriesDtoModeEnum._(String name) : super(name);

  static BuiltSet<TimetableVersionSaveEntriesDtoModeEnum> get values =>
      _$timetableVersionSaveEntriesDtoModeEnumValues;
  static TimetableVersionSaveEntriesDtoModeEnum valueOf(String name) =>
      _$timetableVersionSaveEntriesDtoModeEnumValueOf(name);
}
