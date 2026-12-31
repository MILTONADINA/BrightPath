//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/employment_relationships_duplicate_signal_dto.dart';
import 'package:brightpath_api/src/model/employment_relationships_page_meta_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'employment_relationships_duplicate_signal_page_dto.g.dart';

/// EmploymentRelationshipsDuplicateSignalPageDto
///
/// Properties:
/// * [pagination]
/// * [data]
/// * [meta]
@BuiltValue()
abstract class EmploymentRelationshipsDuplicateSignalPageDto
    implements
        Built<EmploymentRelationshipsDuplicateSignalPageDto,
            EmploymentRelationshipsDuplicateSignalPageDtoBuilder> {
  @BuiltValueField(wireName: r'pagination')
  EmploymentRelationshipsDuplicateSignalPageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'data')
  BuiltList<EmploymentRelationshipsDuplicateSignalDto> get data;

  @BuiltValueField(wireName: r'meta')
  EmploymentRelationshipsPageMetaDto get meta;

  EmploymentRelationshipsDuplicateSignalPageDto._();

  factory EmploymentRelationshipsDuplicateSignalPageDto(
          [void updates(
              EmploymentRelationshipsDuplicateSignalPageDtoBuilder b)]) =
      _$EmploymentRelationshipsDuplicateSignalPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
          EmploymentRelationshipsDuplicateSignalPageDtoBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EmploymentRelationshipsDuplicateSignalPageDto>
      get serializer =>
          _$EmploymentRelationshipsDuplicateSignalPageDtoSerializer();
}

class _$EmploymentRelationshipsDuplicateSignalPageDtoSerializer
    implements
        PrimitiveSerializer<EmploymentRelationshipsDuplicateSignalPageDto> {
  @override
  final Iterable<Type> types = const [
    EmploymentRelationshipsDuplicateSignalPageDto,
    _$EmploymentRelationshipsDuplicateSignalPageDto
  ];

  @override
  final String wireName = r'EmploymentRelationshipsDuplicateSignalPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EmploymentRelationshipsDuplicateSignalPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(
          EmploymentRelationshipsDuplicateSignalPageDtoPaginationEnum),
    );
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(
          BuiltList, [FullType(EmploymentRelationshipsDuplicateSignalDto)]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(EmploymentRelationshipsPageMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    EmploymentRelationshipsDuplicateSignalPageDto object, {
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
    required EmploymentRelationshipsDuplicateSignalPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                EmploymentRelationshipsDuplicateSignalPageDtoPaginationEnum),
          ) as EmploymentRelationshipsDuplicateSignalPageDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList,
                [FullType(EmploymentRelationshipsDuplicateSignalDto)]),
          ) as BuiltList<EmploymentRelationshipsDuplicateSignalDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(EmploymentRelationshipsPageMetaDto),
          ) as EmploymentRelationshipsPageMetaDto;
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
  EmploymentRelationshipsDuplicateSignalPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EmploymentRelationshipsDuplicateSignalPageDtoBuilder();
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

class EmploymentRelationshipsDuplicateSignalPageDtoPaginationEnum
    extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const EmploymentRelationshipsDuplicateSignalPageDtoPaginationEnum
      LIVE_KEYSET =
      _$employmentRelationshipsDuplicateSignalPageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<EmploymentRelationshipsDuplicateSignalPageDtoPaginationEnum>
      get serializer =>
          _$employmentRelationshipsDuplicateSignalPageDtoPaginationEnumSerializer;

  const EmploymentRelationshipsDuplicateSignalPageDtoPaginationEnum._(
      String name)
      : super(name);

  static BuiltSet<EmploymentRelationshipsDuplicateSignalPageDtoPaginationEnum>
      get values =>
          _$employmentRelationshipsDuplicateSignalPageDtoPaginationEnumValues;
  static EmploymentRelationshipsDuplicateSignalPageDtoPaginationEnum valueOf(
          String name) =>
      _$employmentRelationshipsDuplicateSignalPageDtoPaginationEnumValueOf(
          name);
}
