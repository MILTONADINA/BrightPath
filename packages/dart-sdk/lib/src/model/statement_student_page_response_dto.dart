//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/statement_student_page_meta_response_dto.dart';
import 'package:brightpath_api/src/model/statement_student_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'statement_student_page_response_dto.g.dart';

/// StatementStudentPageResponseDto
///
/// Properties:
/// * [pagination]
/// * [data]
/// * [meta]
@BuiltValue()
abstract class StatementStudentPageResponseDto
    implements
        Built<StatementStudentPageResponseDto,
            StatementStudentPageResponseDtoBuilder> {
  @BuiltValueField(wireName: r'pagination')
  StatementStudentPageResponseDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'data')
  BuiltList<StatementStudentResponseDto> get data;

  @BuiltValueField(wireName: r'meta')
  StatementStudentPageMetaResponseDto get meta;

  StatementStudentPageResponseDto._();

  factory StatementStudentPageResponseDto(
          [void updates(StatementStudentPageResponseDtoBuilder b)]) =
      _$StatementStudentPageResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(StatementStudentPageResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<StatementStudentPageResponseDto> get serializer =>
      _$StatementStudentPageResponseDtoSerializer();
}

class _$StatementStudentPageResponseDtoSerializer
    implements PrimitiveSerializer<StatementStudentPageResponseDto> {
  @override
  final Iterable<Type> types = const [
    StatementStudentPageResponseDto,
    _$StatementStudentPageResponseDto
  ];

  @override
  final String wireName = r'StatementStudentPageResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    StatementStudentPageResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType:
          const FullType(StatementStudentPageResponseDtoPaginationEnum),
    );
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType:
          const FullType(BuiltList, [FullType(StatementStudentResponseDto)]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(StatementStudentPageMetaResponseDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    StatementStudentPageResponseDto object, {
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
    required StatementStudentPageResponseDtoBuilder result,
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
                const FullType(StatementStudentPageResponseDtoPaginationEnum),
          ) as StatementStudentPageResponseDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltList, [FullType(StatementStudentResponseDto)]),
          ) as BuiltList<StatementStudentResponseDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(StatementStudentPageMetaResponseDto),
          ) as StatementStudentPageMetaResponseDto;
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
  StatementStudentPageResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = StatementStudentPageResponseDtoBuilder();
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

class StatementStudentPageResponseDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const StatementStudentPageResponseDtoPaginationEnum LIVE_KEYSET =
      _$statementStudentPageResponseDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<StatementStudentPageResponseDtoPaginationEnum>
      get serializer =>
          _$statementStudentPageResponseDtoPaginationEnumSerializer;

  const StatementStudentPageResponseDtoPaginationEnum._(String name)
      : super(name);

  static BuiltSet<StatementStudentPageResponseDtoPaginationEnum> get values =>
      _$statementStudentPageResponseDtoPaginationEnumValues;
  static StatementStudentPageResponseDtoPaginationEnum valueOf(String name) =>
      _$statementStudentPageResponseDtoPaginationEnumValueOf(name);
}
