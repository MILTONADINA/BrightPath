//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/asset_journey_fault_row_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_journey_fault_report_dto.g.dart';

/// AssetJourneyFaultReportDto
///
/// Properties:
/// * [fault]
/// * [outOfServiceId] - The ACTIVE out-of-service control covering the asset
@BuiltValue()
abstract class AssetJourneyFaultReportDto
    implements
        Built<AssetJourneyFaultReportDto, AssetJourneyFaultReportDtoBuilder> {
  @BuiltValueField(wireName: r'fault')
  AssetJourneyFaultRowDto get fault;

  /// The ACTIVE out-of-service control covering the asset
  @BuiltValueField(wireName: r'outOfServiceId')
  String get outOfServiceId;

  AssetJourneyFaultReportDto._();

  factory AssetJourneyFaultReportDto([
    void updates(AssetJourneyFaultReportDtoBuilder b),
  ]) = _$AssetJourneyFaultReportDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetJourneyFaultReportDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetJourneyFaultReportDto> get serializer =>
      _$AssetJourneyFaultReportDtoSerializer();
}

class _$AssetJourneyFaultReportDtoSerializer
    implements PrimitiveSerializer<AssetJourneyFaultReportDto> {
  @override
  final Iterable<Type> types = const [
    AssetJourneyFaultReportDto,
    _$AssetJourneyFaultReportDto,
  ];

  @override
  final String wireName = r'AssetJourneyFaultReportDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetJourneyFaultReportDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'fault';
    yield serializers.serialize(
      object.fault,
      specifiedType: const FullType(AssetJourneyFaultRowDto),
    );
    yield r'outOfServiceId';
    yield serializers.serialize(
      object.outOfServiceId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AssetJourneyFaultReportDto object, {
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
    required AssetJourneyFaultReportDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'fault':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(AssetJourneyFaultRowDto),
                  )
                  as AssetJourneyFaultRowDto;
          result.fault.replace(valueDes);
          break;
        case r'outOfServiceId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.outOfServiceId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssetJourneyFaultReportDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetJourneyFaultReportDtoBuilder();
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
