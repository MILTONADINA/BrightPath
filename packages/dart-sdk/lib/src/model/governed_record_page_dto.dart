//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/governed_choice_dto.dart';
import 'package:brightpath_api/src/model/governed_version_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'governed_record_page_dto.g.dart';

/// GovernedRecordPageDto
///
/// Properties:
/// * [pagination]
/// * [data]
/// * [choices]
/// * [before]
/// * [after]
@BuiltValue()
abstract class GovernedRecordPageDto
    implements Built<GovernedRecordPageDto, GovernedRecordPageDtoBuilder> {
  @BuiltValueField(wireName: r'pagination')
  GovernedRecordPageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'data')
  BuiltList<GovernedVersionDto> get data;

  @BuiltValueField(wireName: r'choices')
  BuiltList<GovernedChoiceDto> get choices;

  @BuiltValueField(wireName: r'before')
  String? get before;

  @BuiltValueField(wireName: r'after')
  String? get after;

  GovernedRecordPageDto._();

  factory GovernedRecordPageDto(
      [void updates(GovernedRecordPageDtoBuilder b)]) = _$GovernedRecordPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(GovernedRecordPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<GovernedRecordPageDto> get serializer =>
      _$GovernedRecordPageDtoSerializer();
}

class _$GovernedRecordPageDtoSerializer
    implements PrimitiveSerializer<GovernedRecordPageDto> {
  @override
  final Iterable<Type> types = const [
    GovernedRecordPageDto,
    _$GovernedRecordPageDto
  ];

  @override
  final String wireName = r'GovernedRecordPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    GovernedRecordPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(GovernedRecordPageDtoPaginationEnum),
    );
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [FullType(GovernedVersionDto)]),
    );
    yield r'choices';
    yield serializers.serialize(
      object.choices,
      specifiedType: const FullType(BuiltList, [FullType(GovernedChoiceDto)]),
    );
    if (object.before != null) {
      yield r'before';
      yield serializers.serialize(
        object.before,
        specifiedType: const FullType(String),
      );
    }
    if (object.after != null) {
      yield r'after';
      yield serializers.serialize(
        object.after,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    GovernedRecordPageDto object, {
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
    required GovernedRecordPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(GovernedRecordPageDtoPaginationEnum),
          ) as GovernedRecordPageDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(GovernedVersionDto)]),
          ) as BuiltList<GovernedVersionDto>;
          result.data.replace(valueDes);
          break;
        case r'choices':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(GovernedChoiceDto)]),
          ) as BuiltList<GovernedChoiceDto>;
          result.choices.replace(valueDes);
          break;
        case r'before':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.before = valueDes;
          break;
        case r'after':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.after = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  GovernedRecordPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = GovernedRecordPageDtoBuilder();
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

class GovernedRecordPageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const GovernedRecordPageDtoPaginationEnum LIVE_KEYSET =
      _$governedRecordPageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<GovernedRecordPageDtoPaginationEnum> get serializer =>
      _$governedRecordPageDtoPaginationEnumSerializer;

  const GovernedRecordPageDtoPaginationEnum._(String name) : super(name);

  static BuiltSet<GovernedRecordPageDtoPaginationEnum> get values =>
      _$governedRecordPageDtoPaginationEnumValues;
  static GovernedRecordPageDtoPaginationEnum valueOf(String name) =>
      _$governedRecordPageDtoPaginationEnumValueOf(name);
}
