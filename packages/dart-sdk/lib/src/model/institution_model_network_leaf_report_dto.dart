//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/institution_model_currency_line_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'institution_model_network_leaf_report_dto.g.dart';

/// InstitutionModelNetworkLeafReportDto
///
/// Properties:
/// * [organizationId]
/// * [name]
/// * [lines]
@BuiltValue()
abstract class InstitutionModelNetworkLeafReportDto
    implements
        Built<
          InstitutionModelNetworkLeafReportDto,
          InstitutionModelNetworkLeafReportDtoBuilder
        > {
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'name')
  String get name;

  @BuiltValueField(wireName: r'lines')
  BuiltList<InstitutionModelCurrencyLineDto> get lines;

  InstitutionModelNetworkLeafReportDto._();

  factory InstitutionModelNetworkLeafReportDto([
    void updates(InstitutionModelNetworkLeafReportDtoBuilder b),
  ]) = _$InstitutionModelNetworkLeafReportDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(InstitutionModelNetworkLeafReportDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<InstitutionModelNetworkLeafReportDto> get serializer =>
      _$InstitutionModelNetworkLeafReportDtoSerializer();
}

class _$InstitutionModelNetworkLeafReportDtoSerializer
    implements PrimitiveSerializer<InstitutionModelNetworkLeafReportDto> {
  @override
  final Iterable<Type> types = const [
    InstitutionModelNetworkLeafReportDto,
    _$InstitutionModelNetworkLeafReportDto,
  ];

  @override
  final String wireName = r'InstitutionModelNetworkLeafReportDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    InstitutionModelNetworkLeafReportDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    yield r'lines';
    yield serializers.serialize(
      object.lines,
      specifiedType: const FullType(BuiltList, [
        FullType(InstitutionModelCurrencyLineDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    InstitutionModelNetworkLeafReportDto object, {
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
    required InstitutionModelNetworkLeafReportDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.name = valueDes;
          break;
        case r'lines':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(InstitutionModelCurrencyLineDto),
                    ]),
                  )
                  as BuiltList<InstitutionModelCurrencyLineDto>;
          result.lines.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  InstitutionModelNetworkLeafReportDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = InstitutionModelNetworkLeafReportDtoBuilder();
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
