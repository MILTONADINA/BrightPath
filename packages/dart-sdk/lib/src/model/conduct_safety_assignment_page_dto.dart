//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/conduct_safety_assignment_row_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'conduct_safety_assignment_page_dto.g.dart';

/// ConductSafetyAssignmentPageDto
///
/// Properties:
/// * [pagination]
/// * [data]
/// * [nextCursor]
@BuiltValue()
abstract class ConductSafetyAssignmentPageDto
    implements
        Built<ConductSafetyAssignmentPageDto,
            ConductSafetyAssignmentPageDtoBuilder> {
  @BuiltValueField(wireName: r'pagination')
  ConductSafetyAssignmentPageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'data')
  BuiltList<ConductSafetyAssignmentRowDto> get data;

  @BuiltValueField(wireName: r'nextCursor')
  String? get nextCursor;

  ConductSafetyAssignmentPageDto._();

  factory ConductSafetyAssignmentPageDto(
          [void updates(ConductSafetyAssignmentPageDtoBuilder b)]) =
      _$ConductSafetyAssignmentPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ConductSafetyAssignmentPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ConductSafetyAssignmentPageDto> get serializer =>
      _$ConductSafetyAssignmentPageDtoSerializer();
}

class _$ConductSafetyAssignmentPageDtoSerializer
    implements PrimitiveSerializer<ConductSafetyAssignmentPageDto> {
  @override
  final Iterable<Type> types = const [
    ConductSafetyAssignmentPageDto,
    _$ConductSafetyAssignmentPageDto
  ];

  @override
  final String wireName = r'ConductSafetyAssignmentPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ConductSafetyAssignmentPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType:
          const FullType(ConductSafetyAssignmentPageDtoPaginationEnum),
    );
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType:
          const FullType(BuiltList, [FullType(ConductSafetyAssignmentRowDto)]),
    );
    yield r'nextCursor';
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
    ConductSafetyAssignmentPageDto object, {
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
    required ConductSafetyAssignmentPageDtoBuilder result,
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
                const FullType(ConductSafetyAssignmentPageDtoPaginationEnum),
          ) as ConductSafetyAssignmentPageDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltList, [FullType(ConductSafetyAssignmentRowDto)]),
          ) as BuiltList<ConductSafetyAssignmentRowDto>;
          result.data.replace(valueDes);
          break;
        case r'nextCursor':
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
  ConductSafetyAssignmentPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ConductSafetyAssignmentPageDtoBuilder();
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

class ConductSafetyAssignmentPageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const ConductSafetyAssignmentPageDtoPaginationEnum LIVE_KEYSET =
      _$conductSafetyAssignmentPageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<ConductSafetyAssignmentPageDtoPaginationEnum>
      get serializer =>
          _$conductSafetyAssignmentPageDtoPaginationEnumSerializer;

  const ConductSafetyAssignmentPageDtoPaginationEnum._(String name)
      : super(name);

  static BuiltSet<ConductSafetyAssignmentPageDtoPaginationEnum> get values =>
      _$conductSafetyAssignmentPageDtoPaginationEnumValues;
  static ConductSafetyAssignmentPageDtoPaginationEnum valueOf(String name) =>
      _$conductSafetyAssignmentPageDtoPaginationEnumValueOf(name);
}
