//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/academic_programme_draft_item_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'academic_programme_draft_page_dto.g.dart';

/// AcademicProgrammeDraftPageDto
///
/// Properties:
/// * [pagination]
/// * [items]
/// * [nextCursor]
@BuiltValue()
abstract class AcademicProgrammeDraftPageDto
    implements
        Built<AcademicProgrammeDraftPageDto,
            AcademicProgrammeDraftPageDtoBuilder> {
  @BuiltValueField(wireName: r'pagination')
  AcademicProgrammeDraftPageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'items')
  BuiltList<AcademicProgrammeDraftItemDto> get items;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  AcademicProgrammeDraftPageDto._();

  factory AcademicProgrammeDraftPageDto(
          [void updates(AcademicProgrammeDraftPageDtoBuilder b)]) =
      _$AcademicProgrammeDraftPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AcademicProgrammeDraftPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AcademicProgrammeDraftPageDto> get serializer =>
      _$AcademicProgrammeDraftPageDtoSerializer();
}

class _$AcademicProgrammeDraftPageDtoSerializer
    implements PrimitiveSerializer<AcademicProgrammeDraftPageDto> {
  @override
  final Iterable<Type> types = const [
    AcademicProgrammeDraftPageDto,
    _$AcademicProgrammeDraftPageDto
  ];

  @override
  final String wireName = r'AcademicProgrammeDraftPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AcademicProgrammeDraftPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType:
          const FullType(AcademicProgrammeDraftPageDtoPaginationEnum),
    );
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType:
          const FullType(BuiltList, [FullType(AcademicProgrammeDraftItemDto)]),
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
    AcademicProgrammeDraftPageDto object, {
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
    required AcademicProgrammeDraftPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(AcademicProgrammeDraftPageDtoPaginationEnum),
          ) as AcademicProgrammeDraftPageDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'items':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltList, [FullType(AcademicProgrammeDraftItemDto)]),
          ) as BuiltList<AcademicProgrammeDraftItemDto>;
          result.items.replace(valueDes);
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
  AcademicProgrammeDraftPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AcademicProgrammeDraftPageDtoBuilder();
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

class AcademicProgrammeDraftPageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const AcademicProgrammeDraftPageDtoPaginationEnum LIVE_KEYSET =
      _$academicProgrammeDraftPageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<AcademicProgrammeDraftPageDtoPaginationEnum>
      get serializer => _$academicProgrammeDraftPageDtoPaginationEnumSerializer;

  const AcademicProgrammeDraftPageDtoPaginationEnum._(String name)
      : super(name);

  static BuiltSet<AcademicProgrammeDraftPageDtoPaginationEnum> get values =>
      _$academicProgrammeDraftPageDtoPaginationEnumValues;
  static AcademicProgrammeDraftPageDtoPaginationEnum valueOf(String name) =>
      _$academicProgrammeDraftPageDtoPaginationEnumValueOf(name);
}
