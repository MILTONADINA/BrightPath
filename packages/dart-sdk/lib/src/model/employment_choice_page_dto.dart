//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/employment_choice_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'employment_choice_page_dto.g.dart';

/// EmploymentChoicePageDto
///
/// Properties:
/// * [pagination]
/// * [data]
/// * [nextCursor]
@BuiltValue()
abstract class EmploymentChoicePageDto
    implements Built<EmploymentChoicePageDto, EmploymentChoicePageDtoBuilder> {
  @BuiltValueField(wireName: r'pagination')
  EmploymentChoicePageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'data')
  BuiltList<EmploymentChoiceDto> get data;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  EmploymentChoicePageDto._();

  factory EmploymentChoicePageDto(
          [void updates(EmploymentChoicePageDtoBuilder b)]) =
      _$EmploymentChoicePageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EmploymentChoicePageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EmploymentChoicePageDto> get serializer =>
      _$EmploymentChoicePageDtoSerializer();
}

class _$EmploymentChoicePageDtoSerializer
    implements PrimitiveSerializer<EmploymentChoicePageDto> {
  @override
  final Iterable<Type> types = const [
    EmploymentChoicePageDto,
    _$EmploymentChoicePageDto
  ];

  @override
  final String wireName = r'EmploymentChoicePageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EmploymentChoicePageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(EmploymentChoicePageDtoPaginationEnum),
    );
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [FullType(EmploymentChoiceDto)]),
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
    EmploymentChoicePageDto object, {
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
    required EmploymentChoicePageDtoBuilder result,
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
                const FullType(EmploymentChoicePageDtoPaginationEnum),
          ) as EmploymentChoicePageDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(EmploymentChoiceDto)]),
          ) as BuiltList<EmploymentChoiceDto>;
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
  EmploymentChoicePageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EmploymentChoicePageDtoBuilder();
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

class EmploymentChoicePageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const EmploymentChoicePageDtoPaginationEnum LIVE_KEYSET =
      _$employmentChoicePageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<EmploymentChoicePageDtoPaginationEnum> get serializer =>
      _$employmentChoicePageDtoPaginationEnumSerializer;

  const EmploymentChoicePageDtoPaginationEnum._(String name) : super(name);

  static BuiltSet<EmploymentChoicePageDtoPaginationEnum> get values =>
      _$employmentChoicePageDtoPaginationEnumValues;
  static EmploymentChoicePageDtoPaginationEnum valueOf(String name) =>
      _$employmentChoicePageDtoPaginationEnumValueOf(name);
}
