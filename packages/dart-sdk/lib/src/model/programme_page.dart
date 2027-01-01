//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/programme_entry.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'programme_page.g.dart';

/// ProgrammePage
///
/// Properties:
/// * [pagination]
/// * [data]
/// * [nextCursor]
@BuiltValue()
abstract class ProgrammePage
    implements Built<ProgrammePage, ProgrammePageBuilder> {
  @BuiltValueField(wireName: r'pagination')
  ProgrammePagePaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'data')
  BuiltList<ProgrammeEntry> get data;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  ProgrammePage._();

  factory ProgrammePage([void updates(ProgrammePageBuilder b)]) =
      _$ProgrammePage;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ProgrammePageBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ProgrammePage> get serializer =>
      _$ProgrammePageSerializer();
}

class _$ProgrammePageSerializer implements PrimitiveSerializer<ProgrammePage> {
  @override
  final Iterable<Type> types = const [ProgrammePage, _$ProgrammePage];

  @override
  final String wireName = r'ProgrammePage';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ProgrammePage object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(ProgrammePagePaginationEnum),
    );
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [FullType(ProgrammeEntry)]),
    );
    yield r'next_cursor';
    yield object.nextCursor == null
        ? null
        : serializers.serialize(
            object.nextCursor,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    ProgrammePage object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required ProgrammePageBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(ProgrammePagePaginationEnum),
          ) as ProgrammePagePaginationEnum;
          result.pagination = valueDes;
          break;
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(ProgrammeEntry)]),
          ) as BuiltList<ProgrammeEntry>;
          result.data.replace(valueDes);
          break;
        case r'next_cursor':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.nextCursor = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ProgrammePage deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ProgrammePageBuilder();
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

class ProgrammePagePaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const ProgrammePagePaginationEnum LIVE_KEYSET =
      _$programmePagePaginationEnum_LIVE_KEYSET;

  static Serializer<ProgrammePagePaginationEnum> get serializer =>
      _$programmePagePaginationEnumSerializer;

  const ProgrammePagePaginationEnum._(String name) : super(name);

  static BuiltSet<ProgrammePagePaginationEnum> get values =>
      _$programmePagePaginationEnumValues;
  static ProgrammePagePaginationEnum valueOf(String name) =>
      _$programmePagePaginationEnumValueOf(name);
}
