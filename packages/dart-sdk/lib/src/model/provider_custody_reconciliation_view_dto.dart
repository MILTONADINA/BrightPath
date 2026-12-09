//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/provider_custody_capability_status_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'provider_custody_reconciliation_view_dto.g.dart';

/// ProviderCustodyReconciliationViewDto
///
/// Properties:
/// * [provider]
/// * [capabilities]
@BuiltValue()
abstract class ProviderCustodyReconciliationViewDto
    implements
        Built<
          ProviderCustodyReconciliationViewDto,
          ProviderCustodyReconciliationViewDtoBuilder
        > {
  @BuiltValueField(wireName: r'provider')
  String get provider;

  @BuiltValueField(wireName: r'capabilities')
  BuiltList<ProviderCustodyCapabilityStatusDto> get capabilities;

  ProviderCustodyReconciliationViewDto._();

  factory ProviderCustodyReconciliationViewDto([
    void updates(ProviderCustodyReconciliationViewDtoBuilder b),
  ]) = _$ProviderCustodyReconciliationViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ProviderCustodyReconciliationViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ProviderCustodyReconciliationViewDto> get serializer =>
      _$ProviderCustodyReconciliationViewDtoSerializer();
}

class _$ProviderCustodyReconciliationViewDtoSerializer
    implements PrimitiveSerializer<ProviderCustodyReconciliationViewDto> {
  @override
  final Iterable<Type> types = const [
    ProviderCustodyReconciliationViewDto,
    _$ProviderCustodyReconciliationViewDto,
  ];

  @override
  final String wireName = r'ProviderCustodyReconciliationViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ProviderCustodyReconciliationViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'provider';
    yield serializers.serialize(
      object.provider,
      specifiedType: const FullType(String),
    );
    yield r'capabilities';
    yield serializers.serialize(
      object.capabilities,
      specifiedType: const FullType(BuiltList, [
        FullType(ProviderCustodyCapabilityStatusDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ProviderCustodyReconciliationViewDto object, {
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
    required ProviderCustodyReconciliationViewDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'provider':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.provider = valueDes;
          break;
        case r'capabilities':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(ProviderCustodyCapabilityStatusDto),
                    ]),
                  )
                  as BuiltList<ProviderCustodyCapabilityStatusDto>;
          result.capabilities.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ProviderCustodyReconciliationViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ProviderCustodyReconciliationViewDtoBuilder();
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
