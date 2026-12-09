//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/clinical_medication_order_list_item_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'clinical_medication_order_page_dto.g.dart';

/// ClinicalMedicationOrderPageDto
///
/// Properties:
/// * [data]
/// * [nextCursor]
/// * [limit]
/// * [projection]
@BuiltValue()
abstract class ClinicalMedicationOrderPageDto
    implements
        Built<
          ClinicalMedicationOrderPageDto,
          ClinicalMedicationOrderPageDtoBuilder
        > {
  @BuiltValueField(wireName: r'data')
  BuiltList<ClinicalMedicationOrderListItemDto> get data;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  @BuiltValueField(wireName: r'limit')
  num get limit;

  @BuiltValueField(wireName: r'projection')
  ClinicalMedicationOrderPageDtoProjectionEnum get projection;
  // enum projectionEnum {  clinical,  general,  };

  ClinicalMedicationOrderPageDto._();

  factory ClinicalMedicationOrderPageDto([
    void updates(ClinicalMedicationOrderPageDtoBuilder b),
  ]) = _$ClinicalMedicationOrderPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ClinicalMedicationOrderPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ClinicalMedicationOrderPageDto> get serializer =>
      _$ClinicalMedicationOrderPageDtoSerializer();
}

class _$ClinicalMedicationOrderPageDtoSerializer
    implements PrimitiveSerializer<ClinicalMedicationOrderPageDto> {
  @override
  final Iterable<Type> types = const [
    ClinicalMedicationOrderPageDto,
    _$ClinicalMedicationOrderPageDto,
  ];

  @override
  final String wireName = r'ClinicalMedicationOrderPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ClinicalMedicationOrderPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(ClinicalMedicationOrderListItemDto),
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
      specifiedType: const FullType(
        ClinicalMedicationOrderPageDtoProjectionEnum,
      ),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ClinicalMedicationOrderPageDto object, {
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
    required ClinicalMedicationOrderPageDtoBuilder result,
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
                      FullType(ClinicalMedicationOrderListItemDto),
                    ]),
                  )
                  as BuiltList<ClinicalMedicationOrderListItemDto>;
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
                      ClinicalMedicationOrderPageDtoProjectionEnum,
                    ),
                  )
                  as ClinicalMedicationOrderPageDtoProjectionEnum;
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
  ClinicalMedicationOrderPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ClinicalMedicationOrderPageDtoBuilder();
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

class ClinicalMedicationOrderPageDtoProjectionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'clinical')
  static const ClinicalMedicationOrderPageDtoProjectionEnum clinical =
      _$clinicalMedicationOrderPageDtoProjectionEnum_clinical;
  @BuiltValueEnumConst(wireName: r'general')
  static const ClinicalMedicationOrderPageDtoProjectionEnum general =
      _$clinicalMedicationOrderPageDtoProjectionEnum_general;

  static Serializer<ClinicalMedicationOrderPageDtoProjectionEnum>
  get serializer => _$clinicalMedicationOrderPageDtoProjectionEnumSerializer;

  const ClinicalMedicationOrderPageDtoProjectionEnum._(String name)
    : super(name);

  static BuiltSet<ClinicalMedicationOrderPageDtoProjectionEnum> get values =>
      _$clinicalMedicationOrderPageDtoProjectionEnumValues;
  static ClinicalMedicationOrderPageDtoProjectionEnum valueOf(String name) =>
      _$clinicalMedicationOrderPageDtoProjectionEnumValueOf(name);
}
