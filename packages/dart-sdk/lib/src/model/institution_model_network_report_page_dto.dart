//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/institution_model_network_leaf_report_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/institution_model_page_meta_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'institution_model_network_report_page_dto.g.dart';

/// InstitutionModelNetworkReportPageDto
///
/// Properties:
/// * [data]
/// * [meta]
/// * [notShown] - Leaves without an explicit grant are omitted, not counted.
@BuiltValue()
abstract class InstitutionModelNetworkReportPageDto
    implements
        Built<
          InstitutionModelNetworkReportPageDto,
          InstitutionModelNetworkReportPageDtoBuilder
        > {
  @BuiltValueField(wireName: r'data')
  BuiltList<InstitutionModelNetworkLeafReportDto> get data;

  @BuiltValueField(wireName: r'meta')
  InstitutionModelPageMetaDto get meta;

  /// Leaves without an explicit grant are omitted, not counted.
  @BuiltValueField(wireName: r'not_shown')
  String get notShown;

  InstitutionModelNetworkReportPageDto._();

  factory InstitutionModelNetworkReportPageDto([
    void updates(InstitutionModelNetworkReportPageDtoBuilder b),
  ]) = _$InstitutionModelNetworkReportPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(InstitutionModelNetworkReportPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<InstitutionModelNetworkReportPageDto> get serializer =>
      _$InstitutionModelNetworkReportPageDtoSerializer();
}

class _$InstitutionModelNetworkReportPageDtoSerializer
    implements PrimitiveSerializer<InstitutionModelNetworkReportPageDto> {
  @override
  final Iterable<Type> types = const [
    InstitutionModelNetworkReportPageDto,
    _$InstitutionModelNetworkReportPageDto,
  ];

  @override
  final String wireName = r'InstitutionModelNetworkReportPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    InstitutionModelNetworkReportPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(InstitutionModelNetworkLeafReportDto),
      ]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(InstitutionModelPageMetaDto),
    );
    yield r'not_shown';
    yield serializers.serialize(
      object.notShown,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    InstitutionModelNetworkReportPageDto object, {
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
    required InstitutionModelNetworkReportPageDtoBuilder result,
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
                      FullType(InstitutionModelNetworkLeafReportDto),
                    ]),
                  )
                  as BuiltList<InstitutionModelNetworkLeafReportDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(InstitutionModelPageMetaDto),
                  )
                  as InstitutionModelPageMetaDto;
          result.meta.replace(valueDes);
          break;
        case r'not_shown':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.notShown = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  InstitutionModelNetworkReportPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = InstitutionModelNetworkReportPageDtoBuilder();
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
