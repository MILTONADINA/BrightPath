//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/cancellation_terms_school_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'cancellation_terms_school_page_dto.g.dart';

/// CancellationTermsSchoolPageDto
///
/// Properties:
/// * [pagination]
/// * [items]
/// * [nextCursor]
@BuiltValue()
abstract class CancellationTermsSchoolPageDto
    implements
        Built<CancellationTermsSchoolPageDto,
            CancellationTermsSchoolPageDtoBuilder> {
  @BuiltValueField(wireName: r'pagination')
  CancellationTermsSchoolPageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'items')
  BuiltList<CancellationTermsSchoolDto> get items;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  CancellationTermsSchoolPageDto._();

  factory CancellationTermsSchoolPageDto(
          [void updates(CancellationTermsSchoolPageDtoBuilder b)]) =
      _$CancellationTermsSchoolPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CancellationTermsSchoolPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CancellationTermsSchoolPageDto> get serializer =>
      _$CancellationTermsSchoolPageDtoSerializer();
}

class _$CancellationTermsSchoolPageDtoSerializer
    implements PrimitiveSerializer<CancellationTermsSchoolPageDto> {
  @override
  final Iterable<Type> types = const [
    CancellationTermsSchoolPageDto,
    _$CancellationTermsSchoolPageDto
  ];

  @override
  final String wireName = r'CancellationTermsSchoolPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CancellationTermsSchoolPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType:
          const FullType(CancellationTermsSchoolPageDtoPaginationEnum),
    );
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType:
          const FullType(BuiltList, [FullType(CancellationTermsSchoolDto)]),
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
    CancellationTermsSchoolPageDto object, {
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
    required CancellationTermsSchoolPageDtoBuilder result,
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
                const FullType(CancellationTermsSchoolPageDtoPaginationEnum),
          ) as CancellationTermsSchoolPageDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'items':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltList, [FullType(CancellationTermsSchoolDto)]),
          ) as BuiltList<CancellationTermsSchoolDto>;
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
  CancellationTermsSchoolPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CancellationTermsSchoolPageDtoBuilder();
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

class CancellationTermsSchoolPageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const CancellationTermsSchoolPageDtoPaginationEnum LIVE_KEYSET =
      _$cancellationTermsSchoolPageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<CancellationTermsSchoolPageDtoPaginationEnum>
      get serializer =>
          _$cancellationTermsSchoolPageDtoPaginationEnumSerializer;

  const CancellationTermsSchoolPageDtoPaginationEnum._(String name)
      : super(name);

  static BuiltSet<CancellationTermsSchoolPageDtoPaginationEnum> get values =>
      _$cancellationTermsSchoolPageDtoPaginationEnumValues;
  static CancellationTermsSchoolPageDtoPaginationEnum valueOf(String name) =>
      _$cancellationTermsSchoolPageDtoPaginationEnumValueOf(name);
}
