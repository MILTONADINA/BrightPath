//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/lms_governed_record_row_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_governed_record_page_dto.g.dart';

/// LmsGovernedRecordPageDto
///
/// Properties:
/// * [items]
/// * [pagination]
/// * [nextAfter]
@BuiltValue()
abstract class LmsGovernedRecordPageDto
    implements
        Built<LmsGovernedRecordPageDto, LmsGovernedRecordPageDtoBuilder> {
  @BuiltValueField(wireName: r'items')
  BuiltList<LmsGovernedRecordRowDto> get items;

  @BuiltValueField(wireName: r'pagination')
  LmsGovernedRecordPageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'nextAfter')
  String? get nextAfter;

  LmsGovernedRecordPageDto._();

  factory LmsGovernedRecordPageDto(
          [void updates(LmsGovernedRecordPageDtoBuilder b)]) =
      _$LmsGovernedRecordPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsGovernedRecordPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsGovernedRecordPageDto> get serializer =>
      _$LmsGovernedRecordPageDtoSerializer();
}

class _$LmsGovernedRecordPageDtoSerializer
    implements PrimitiveSerializer<LmsGovernedRecordPageDto> {
  @override
  final Iterable<Type> types = const [
    LmsGovernedRecordPageDto,
    _$LmsGovernedRecordPageDto
  ];

  @override
  final String wireName = r'LmsGovernedRecordPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsGovernedRecordPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType:
          const FullType(BuiltList, [FullType(LmsGovernedRecordRowDto)]),
    );
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(LmsGovernedRecordPageDtoPaginationEnum),
    );
    yield r'nextAfter';
    yield object.nextAfter == null
        ? null
        : serializers.serialize(
            object.nextAfter,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsGovernedRecordPageDto object, {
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
    required LmsGovernedRecordPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'items':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(LmsGovernedRecordRowDto)]),
          ) as BuiltList<LmsGovernedRecordRowDto>;
          result.items.replace(valueDes);
          break;
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(LmsGovernedRecordPageDtoPaginationEnum),
          ) as LmsGovernedRecordPageDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'nextAfter':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.nextAfter = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsGovernedRecordPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsGovernedRecordPageDtoBuilder();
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

class LmsGovernedRecordPageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const LmsGovernedRecordPageDtoPaginationEnum LIVE_KEYSET =
      _$lmsGovernedRecordPageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<LmsGovernedRecordPageDtoPaginationEnum> get serializer =>
      _$lmsGovernedRecordPageDtoPaginationEnumSerializer;

  const LmsGovernedRecordPageDtoPaginationEnum._(String name) : super(name);

  static BuiltSet<LmsGovernedRecordPageDtoPaginationEnum> get values =>
      _$lmsGovernedRecordPageDtoPaginationEnumValues;
  static LmsGovernedRecordPageDtoPaginationEnum valueOf(String name) =>
      _$lmsGovernedRecordPageDtoPaginationEnumValueOf(name);
}
