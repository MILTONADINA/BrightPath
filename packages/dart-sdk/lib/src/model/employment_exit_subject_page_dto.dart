//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/employment_exit_subject_view.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'employment_exit_subject_page_dto.g.dart';

/// EmploymentExitSubjectPageDto
///
/// Properties:
/// * [pagination]
/// * [items]
/// * [nextCursor]
@BuiltValue()
abstract class EmploymentExitSubjectPageDto
    implements
        Built<EmploymentExitSubjectPageDto,
            EmploymentExitSubjectPageDtoBuilder> {
  @BuiltValueField(wireName: r'pagination')
  EmploymentExitSubjectPageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'items')
  BuiltList<EmploymentExitSubjectView> get items;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  EmploymentExitSubjectPageDto._();

  factory EmploymentExitSubjectPageDto(
          [void updates(EmploymentExitSubjectPageDtoBuilder b)]) =
      _$EmploymentExitSubjectPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EmploymentExitSubjectPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EmploymentExitSubjectPageDto> get serializer =>
      _$EmploymentExitSubjectPageDtoSerializer();
}

class _$EmploymentExitSubjectPageDtoSerializer
    implements PrimitiveSerializer<EmploymentExitSubjectPageDto> {
  @override
  final Iterable<Type> types = const [
    EmploymentExitSubjectPageDto,
    _$EmploymentExitSubjectPageDto
  ];

  @override
  final String wireName = r'EmploymentExitSubjectPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EmploymentExitSubjectPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(EmploymentExitSubjectPageDtoPaginationEnum),
    );
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType:
          const FullType(BuiltList, [FullType(EmploymentExitSubjectView)]),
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
    EmploymentExitSubjectPageDto object, {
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
    required EmploymentExitSubjectPageDtoBuilder result,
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
                const FullType(EmploymentExitSubjectPageDtoPaginationEnum),
          ) as EmploymentExitSubjectPageDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'items':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltList, [FullType(EmploymentExitSubjectView)]),
          ) as BuiltList<EmploymentExitSubjectView>;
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
  EmploymentExitSubjectPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EmploymentExitSubjectPageDtoBuilder();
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

class EmploymentExitSubjectPageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const EmploymentExitSubjectPageDtoPaginationEnum LIVE_KEYSET =
      _$employmentExitSubjectPageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<EmploymentExitSubjectPageDtoPaginationEnum>
      get serializer => _$employmentExitSubjectPageDtoPaginationEnumSerializer;

  const EmploymentExitSubjectPageDtoPaginationEnum._(String name) : super(name);

  static BuiltSet<EmploymentExitSubjectPageDtoPaginationEnum> get values =>
      _$employmentExitSubjectPageDtoPaginationEnumValues;
  static EmploymentExitSubjectPageDtoPaginationEnum valueOf(String name) =>
      _$employmentExitSubjectPageDtoPaginationEnumValueOf(name);
}
