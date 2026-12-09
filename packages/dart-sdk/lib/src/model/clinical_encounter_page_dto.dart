//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/clinical_encounter_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'clinical_encounter_page_dto.g.dart';

/// ClinicalEncounterPageDto
///
/// Properties:
/// * [data]
/// * [nextCursor]
/// * [limit]
/// * [projection]
@BuiltValue()
abstract class ClinicalEncounterPageDto
    implements
        Built<ClinicalEncounterPageDto, ClinicalEncounterPageDtoBuilder> {
  @BuiltValueField(wireName: r'data')
  BuiltList<ClinicalEncounterDto> get data;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  @BuiltValueField(wireName: r'limit')
  num get limit;

  @BuiltValueField(wireName: r'projection')
  ClinicalEncounterPageDtoProjectionEnum get projection;
  // enum projectionEnum {  clinical,  general,  };

  ClinicalEncounterPageDto._();

  factory ClinicalEncounterPageDto([
    void updates(ClinicalEncounterPageDtoBuilder b),
  ]) = _$ClinicalEncounterPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ClinicalEncounterPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ClinicalEncounterPageDto> get serializer =>
      _$ClinicalEncounterPageDtoSerializer();
}

class _$ClinicalEncounterPageDtoSerializer
    implements PrimitiveSerializer<ClinicalEncounterPageDto> {
  @override
  final Iterable<Type> types = const [
    ClinicalEncounterPageDto,
    _$ClinicalEncounterPageDto,
  ];

  @override
  final String wireName = r'ClinicalEncounterPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ClinicalEncounterPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(ClinicalEncounterDto),
      ]),
    );
    yield r'next_cursor';
    yield object.nextCursor == null
        ? null
        : serializers.serialize(
            object.nextCursor,
            specifiedType: const FullType.nullable(String),
          );
    yield r'limit';
    yield serializers.serialize(
      object.limit,
      specifiedType: const FullType(num),
    );
    yield r'projection';
    yield serializers.serialize(
      object.projection,
      specifiedType: const FullType(ClinicalEncounterPageDtoProjectionEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ClinicalEncounterPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(
      serializers,
      object,
      specifiedType: specifiedType,
    ).toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required ClinicalEncounterPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'data':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(ClinicalEncounterDto),
                    ]),
                  )
                  as BuiltList<ClinicalEncounterDto>;
          result.data.replace(valueDes);
          break;
        case r'next_cursor':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.nextCursor = valueDes;
          break;
        case r'limit':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.limit = valueDes;
          break;
        case r'projection':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      ClinicalEncounterPageDtoProjectionEnum,
                    ),
                  )
                  as ClinicalEncounterPageDtoProjectionEnum;
          result.projection = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ClinicalEncounterPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ClinicalEncounterPageDtoBuilder();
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

class ClinicalEncounterPageDtoProjectionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'clinical')
  static const ClinicalEncounterPageDtoProjectionEnum clinical =
      _$clinicalEncounterPageDtoProjectionEnum_clinical;
  @BuiltValueEnumConst(wireName: r'general')
  static const ClinicalEncounterPageDtoProjectionEnum general =
      _$clinicalEncounterPageDtoProjectionEnum_general;

  static Serializer<ClinicalEncounterPageDtoProjectionEnum> get serializer =>
      _$clinicalEncounterPageDtoProjectionEnumSerializer;

  const ClinicalEncounterPageDtoProjectionEnum._(String name) : super(name);

  static BuiltSet<ClinicalEncounterPageDtoProjectionEnum> get values =>
      _$clinicalEncounterPageDtoProjectionEnumValues;
  static ClinicalEncounterPageDtoProjectionEnum valueOf(String name) =>
      _$clinicalEncounterPageDtoProjectionEnumValueOf(name);
}
