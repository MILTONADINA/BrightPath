//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/staff_candidate_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'staff_candidate_page_dto.g.dart';

/// StaffCandidatePageDto
///
/// Properties:
/// * [items]
/// * [nextCursor]
/// * [pagination]
@BuiltValue()
abstract class StaffCandidatePageDto
    implements Built<StaffCandidatePageDto, StaffCandidatePageDtoBuilder> {
  @BuiltValueField(wireName: r'items')
  BuiltList<StaffCandidateDto> get items;

  @BuiltValueField(wireName: r'nextCursor')
  String? get nextCursor;

  @BuiltValueField(wireName: r'pagination')
  StaffCandidatePageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  StaffCandidatePageDto._();

  factory StaffCandidatePageDto(
      [void updates(StaffCandidatePageDtoBuilder b)]) = _$StaffCandidatePageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(StaffCandidatePageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<StaffCandidatePageDto> get serializer =>
      _$StaffCandidatePageDtoSerializer();
}

class _$StaffCandidatePageDtoSerializer
    implements PrimitiveSerializer<StaffCandidatePageDto> {
  @override
  final Iterable<Type> types = const [
    StaffCandidatePageDto,
    _$StaffCandidatePageDto
  ];

  @override
  final String wireName = r'StaffCandidatePageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    StaffCandidatePageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(BuiltList, [FullType(StaffCandidateDto)]),
    );
    yield r'nextCursor';
    yield object.nextCursor == null
        ? null
        : serializers.serialize(
            object.nextCursor,
            specifiedType: const FullType.nullable(String),
          );
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(StaffCandidatePageDtoPaginationEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    StaffCandidatePageDto object, {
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
    required StaffCandidatePageDtoBuilder result,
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
                const FullType(BuiltList, [FullType(StaffCandidateDto)]),
          ) as BuiltList<StaffCandidateDto>;
          result.items.replace(valueDes);
          break;
        case r'nextCursor':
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
            specifiedType: const FullType(StaffCandidatePageDtoPaginationEnum),
          ) as StaffCandidatePageDtoPaginationEnum;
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
  StaffCandidatePageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = StaffCandidatePageDtoBuilder();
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

class StaffCandidatePageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const StaffCandidatePageDtoPaginationEnum LIVE_KEYSET =
      _$staffCandidatePageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<StaffCandidatePageDtoPaginationEnum> get serializer =>
      _$staffCandidatePageDtoPaginationEnumSerializer;

  const StaffCandidatePageDtoPaginationEnum._(String name) : super(name);

  static BuiltSet<StaffCandidatePageDtoPaginationEnum> get values =>
      _$staffCandidatePageDtoPaginationEnumValues;
  static StaffCandidatePageDtoPaginationEnum valueOf(String name) =>
      _$staffCandidatePageDtoPaginationEnumValueOf(name);
}
