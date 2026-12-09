//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'provider_data_exchange_import_correction_dto.g.dart';

/// ProviderDataExchangeImportCorrectionDto
///
/// Properties:
/// * [index]
/// * [field]
/// * [reason]
/// * [code]
@BuiltValue()
abstract class ProviderDataExchangeImportCorrectionDto
    implements
        Built<
          ProviderDataExchangeImportCorrectionDto,
          ProviderDataExchangeImportCorrectionDtoBuilder
        > {
  @BuiltValueField(wireName: r'index')
  num get index;

  @BuiltValueField(wireName: r'field')
  String get field;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'code')
  String get code;

  ProviderDataExchangeImportCorrectionDto._();

  factory ProviderDataExchangeImportCorrectionDto([
    void updates(ProviderDataExchangeImportCorrectionDtoBuilder b),
  ]) = _$ProviderDataExchangeImportCorrectionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ProviderDataExchangeImportCorrectionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ProviderDataExchangeImportCorrectionDto> get serializer =>
      _$ProviderDataExchangeImportCorrectionDtoSerializer();
}

class _$ProviderDataExchangeImportCorrectionDtoSerializer
    implements PrimitiveSerializer<ProviderDataExchangeImportCorrectionDto> {
  @override
  final Iterable<Type> types = const [
    ProviderDataExchangeImportCorrectionDto,
    _$ProviderDataExchangeImportCorrectionDto,
  ];

  @override
  final String wireName = r'ProviderDataExchangeImportCorrectionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ProviderDataExchangeImportCorrectionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'index';
    yield serializers.serialize(
      object.index,
      specifiedType: const FullType(num),
    );
    yield r'field';
    yield serializers.serialize(
      object.field,
      specifiedType: const FullType(String),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'code';
    yield serializers.serialize(
      object.code,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ProviderDataExchangeImportCorrectionDto object, {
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
    required ProviderDataExchangeImportCorrectionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'index':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.index = valueDes;
          break;
        case r'field':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.field = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
          break;
        case r'code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.code = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ProviderDataExchangeImportCorrectionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ProviderDataExchangeImportCorrectionDtoBuilder();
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
