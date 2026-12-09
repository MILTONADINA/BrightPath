//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'admissions_packet_correction_dto.g.dart';

/// AdmissionsPacketCorrectionDto
///
/// Properties:
/// * [correctionVersion]
/// * [baseVersion]
/// * [correctionKind]
/// * [createdAt]
@BuiltValue()
abstract class AdmissionsPacketCorrectionDto
    implements
        Built<
          AdmissionsPacketCorrectionDto,
          AdmissionsPacketCorrectionDtoBuilder
        > {
  @BuiltValueField(wireName: r'correction_version')
  num get correctionVersion;

  @BuiltValueField(wireName: r'base_version')
  num get baseVersion;

  @BuiltValueField(wireName: r'correction_kind')
  String get correctionKind;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  AdmissionsPacketCorrectionDto._();

  factory AdmissionsPacketCorrectionDto([
    void updates(AdmissionsPacketCorrectionDtoBuilder b),
  ]) = _$AdmissionsPacketCorrectionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AdmissionsPacketCorrectionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AdmissionsPacketCorrectionDto> get serializer =>
      _$AdmissionsPacketCorrectionDtoSerializer();
}

class _$AdmissionsPacketCorrectionDtoSerializer
    implements PrimitiveSerializer<AdmissionsPacketCorrectionDto> {
  @override
  final Iterable<Type> types = const [
    AdmissionsPacketCorrectionDto,
    _$AdmissionsPacketCorrectionDto,
  ];

  @override
  final String wireName = r'AdmissionsPacketCorrectionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AdmissionsPacketCorrectionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'correction_version';
    yield serializers.serialize(
      object.correctionVersion,
      specifiedType: const FullType(num),
    );
    yield r'base_version';
    yield serializers.serialize(
      object.baseVersion,
      specifiedType: const FullType(num),
    );
    yield r'correction_kind';
    yield serializers.serialize(
      object.correctionKind,
      specifiedType: const FullType(String),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AdmissionsPacketCorrectionDto object, {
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
    required AdmissionsPacketCorrectionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'correction_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.correctionVersion = valueDes;
          break;
        case r'base_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.baseVersion = valueDes;
          break;
        case r'correction_kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.correctionKind = valueDes;
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.createdAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AdmissionsPacketCorrectionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AdmissionsPacketCorrectionDtoBuilder();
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
