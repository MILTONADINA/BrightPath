//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/alumni_evidence_list_item_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_evidence_page_dto.g.dart';

/// AlumniEvidencePageDto
///
/// Properties:
/// * [data]
/// * [nextCursor]
/// * [pagination]
@BuiltValue()
abstract class AlumniEvidencePageDto
    implements Built<AlumniEvidencePageDto, AlumniEvidencePageDtoBuilder> {
  @BuiltValueField(wireName: r'data')
  BuiltList<AlumniEvidenceListItemDto> get data;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  @BuiltValueField(wireName: r'pagination')
  AlumniEvidencePageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  AlumniEvidencePageDto._();

  factory AlumniEvidencePageDto(
      [void updates(AlumniEvidencePageDtoBuilder b)]) = _$AlumniEvidencePageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniEvidencePageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniEvidencePageDto> get serializer =>
      _$AlumniEvidencePageDtoSerializer();
}

class _$AlumniEvidencePageDtoSerializer
    implements PrimitiveSerializer<AlumniEvidencePageDto> {
  @override
  final Iterable<Type> types = const [
    AlumniEvidencePageDto,
    _$AlumniEvidencePageDto
  ];

  @override
  final String wireName = r'AlumniEvidencePageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniEvidencePageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType:
          const FullType(BuiltList, [FullType(AlumniEvidenceListItemDto)]),
    );
    yield r'next_cursor';
    yield object.nextCursor == null
        ? null
        : serializers.serialize(
            object.nextCursor,
            specifiedType: const FullType.nullable(String),
          );
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(AlumniEvidencePageDtoPaginationEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniEvidencePageDto object, {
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
    required AlumniEvidencePageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltList, [FullType(AlumniEvidenceListItemDto)]),
          ) as BuiltList<AlumniEvidenceListItemDto>;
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
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(AlumniEvidencePageDtoPaginationEnum),
          ) as AlumniEvidencePageDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniEvidencePageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniEvidencePageDtoBuilder();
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

class AlumniEvidencePageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const AlumniEvidencePageDtoPaginationEnum LIVE_KEYSET =
      _$alumniEvidencePageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<AlumniEvidencePageDtoPaginationEnum> get serializer =>
      _$alumniEvidencePageDtoPaginationEnumSerializer;

  const AlumniEvidencePageDtoPaginationEnum._(String name) : super(name);

  static BuiltSet<AlumniEvidencePageDtoPaginationEnum> get values =>
      _$alumniEvidencePageDtoPaginationEnumValues;
  static AlumniEvidencePageDtoPaginationEnum valueOf(String name) =>
      _$alumniEvidencePageDtoPaginationEnumValueOf(name);
}
