//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'durable_process_read_residual_exposure_dto.g.dart';

/// DurableProcessReadResidualExposureDto
///
/// Properties:
/// * [nonRecallable] - Bytes already delivered, buffered or in flight before revocation takes effect cannot be recalled.
/// * [statement]
@BuiltValue()
abstract class DurableProcessReadResidualExposureDto
    implements
        Built<
          DurableProcessReadResidualExposureDto,
          DurableProcessReadResidualExposureDtoBuilder
        > {
  /// Bytes already delivered, buffered or in flight before revocation takes effect cannot be recalled.
  @BuiltValueField(wireName: r'non_recallable')
  bool get nonRecallable;

  @BuiltValueField(wireName: r'statement')
  String get statement;

  DurableProcessReadResidualExposureDto._();

  factory DurableProcessReadResidualExposureDto([
    void updates(DurableProcessReadResidualExposureDtoBuilder b),
  ]) = _$DurableProcessReadResidualExposureDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(DurableProcessReadResidualExposureDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<DurableProcessReadResidualExposureDto> get serializer =>
      _$DurableProcessReadResidualExposureDtoSerializer();
}

class _$DurableProcessReadResidualExposureDtoSerializer
    implements PrimitiveSerializer<DurableProcessReadResidualExposureDto> {
  @override
  final Iterable<Type> types = const [
    DurableProcessReadResidualExposureDto,
    _$DurableProcessReadResidualExposureDto,
  ];

  @override
  final String wireName = r'DurableProcessReadResidualExposureDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    DurableProcessReadResidualExposureDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'non_recallable';
    yield serializers.serialize(
      object.nonRecallable,
      specifiedType: const FullType(bool),
    );
    yield r'statement';
    yield serializers.serialize(
      object.statement,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    DurableProcessReadResidualExposureDto object, {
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
    required DurableProcessReadResidualExposureDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'non_recallable':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.nonRecallable = valueDes;
          break;
        case r'statement':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.statement = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  DurableProcessReadResidualExposureDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = DurableProcessReadResidualExposureDtoBuilder();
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
