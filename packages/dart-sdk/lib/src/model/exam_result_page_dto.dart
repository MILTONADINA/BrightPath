//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/exam_result_view_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'exam_result_page_dto.g.dart';

/// ExamResultPageDto
///
/// Properties:
/// * [nextCursor]
/// * [pagination]
/// * [items]
@BuiltValue()
abstract class ExamResultPageDto
    implements Built<ExamResultPageDto, ExamResultPageDtoBuilder> {
  @BuiltValueField(wireName: r'nextCursor')
  String? get nextCursor;

  @BuiltValueField(wireName: r'pagination')
  ExamResultPageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'items')
  BuiltList<ExamResultViewDto> get items;

  ExamResultPageDto._();

  factory ExamResultPageDto([void updates(ExamResultPageDtoBuilder b)]) =
      _$ExamResultPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ExamResultPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ExamResultPageDto> get serializer =>
      _$ExamResultPageDtoSerializer();
}

class _$ExamResultPageDtoSerializer
    implements PrimitiveSerializer<ExamResultPageDto> {
  @override
  final Iterable<Type> types = const [ExamResultPageDto, _$ExamResultPageDto];

  @override
  final String wireName = r'ExamResultPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ExamResultPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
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
      specifiedType: const FullType(ExamResultPageDtoPaginationEnum),
    );
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(BuiltList, [FullType(ExamResultViewDto)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ExamResultPageDto object, {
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
    required ExamResultPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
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
            specifiedType: const FullType(ExamResultPageDtoPaginationEnum),
          ) as ExamResultPageDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'items':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(ExamResultViewDto)]),
          ) as BuiltList<ExamResultViewDto>;
          result.items.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ExamResultPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ExamResultPageDtoBuilder();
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

class ExamResultPageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const ExamResultPageDtoPaginationEnum LIVE_KEYSET =
      _$examResultPageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<ExamResultPageDtoPaginationEnum> get serializer =>
      _$examResultPageDtoPaginationEnumSerializer;

  const ExamResultPageDtoPaginationEnum._(String name) : super(name);

  static BuiltSet<ExamResultPageDtoPaginationEnum> get values =>
      _$examResultPageDtoPaginationEnumValues;
  static ExamResultPageDtoPaginationEnum valueOf(String name) =>
      _$examResultPageDtoPaginationEnumValueOf(name);
}
