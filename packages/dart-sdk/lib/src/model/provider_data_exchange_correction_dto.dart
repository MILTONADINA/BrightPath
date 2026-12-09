//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'provider_data_exchange_correction_dto.g.dart';

/// ProviderDataExchangeCorrectionDto
///
/// Properties:
/// * [field]
/// * [reason]
/// * [schemaVersion]
@BuiltValue()
abstract class ProviderDataExchangeCorrectionDto
    implements
        Built<
          ProviderDataExchangeCorrectionDto,
          ProviderDataExchangeCorrectionDtoBuilder
        > {
  @BuiltValueField(wireName: r'field')
  String get field;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'schema_version')
  String? get schemaVersion;

  ProviderDataExchangeCorrectionDto._();

  factory ProviderDataExchangeCorrectionDto([
    void updates(ProviderDataExchangeCorrectionDtoBuilder b),
  ]) = _$ProviderDataExchangeCorrectionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ProviderDataExchangeCorrectionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ProviderDataExchangeCorrectionDto> get serializer =>
      _$ProviderDataExchangeCorrectionDtoSerializer();
}

class _$ProviderDataExchangeCorrectionDtoSerializer
    implements PrimitiveSerializer<ProviderDataExchangeCorrectionDto> {
  @override
  final Iterable<Type> types = const [
    ProviderDataExchangeCorrectionDto,
    _$ProviderDataExchangeCorrectionDto,
  ];

  @override
  final String wireName = r'ProviderDataExchangeCorrectionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ProviderDataExchangeCorrectionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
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
    if (object.schemaVersion != null) {
      yield r'schema_version';
      yield serializers.serialize(
        object.schemaVersion,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    ProviderDataExchangeCorrectionDto object, {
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
    required ProviderDataExchangeCorrectionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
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
        case r'schema_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.schemaVersion = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ProviderDataExchangeCorrectionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ProviderDataExchangeCorrectionDtoBuilder();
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
