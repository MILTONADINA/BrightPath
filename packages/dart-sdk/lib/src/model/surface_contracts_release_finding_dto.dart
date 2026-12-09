//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'surface_contracts_release_finding_dto.g.dart';

/// SurfaceContractsReleaseFindingDto
///
/// Properties:
/// * [reason]
/// * [code]
/// * [subject] - Non-secret locator (kind, member name or structural path)
@BuiltValue()
abstract class SurfaceContractsReleaseFindingDto
    implements
        Built<
          SurfaceContractsReleaseFindingDto,
          SurfaceContractsReleaseFindingDtoBuilder
        > {
  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'code')
  String get code;

  /// Non-secret locator (kind, member name or structural path)
  @BuiltValueField(wireName: r'subject')
  String get subject;

  SurfaceContractsReleaseFindingDto._();

  factory SurfaceContractsReleaseFindingDto([
    void updates(SurfaceContractsReleaseFindingDtoBuilder b),
  ]) = _$SurfaceContractsReleaseFindingDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SurfaceContractsReleaseFindingDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SurfaceContractsReleaseFindingDto> get serializer =>
      _$SurfaceContractsReleaseFindingDtoSerializer();
}

class _$SurfaceContractsReleaseFindingDtoSerializer
    implements PrimitiveSerializer<SurfaceContractsReleaseFindingDto> {
  @override
  final Iterable<Type> types = const [
    SurfaceContractsReleaseFindingDto,
    _$SurfaceContractsReleaseFindingDto,
  ];

  @override
  final String wireName = r'SurfaceContractsReleaseFindingDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SurfaceContractsReleaseFindingDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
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
    yield r'subject';
    yield serializers.serialize(
      object.subject,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SurfaceContractsReleaseFindingDto object, {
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
    required SurfaceContractsReleaseFindingDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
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
        case r'subject':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.subject = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SurfaceContractsReleaseFindingDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SurfaceContractsReleaseFindingDtoBuilder();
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
