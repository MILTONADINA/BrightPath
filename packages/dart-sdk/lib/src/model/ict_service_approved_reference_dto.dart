//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'ict_service_approved_reference_dto.g.dart';

/// IctServiceApprovedReferenceDto
///
/// Properties:
/// * [kind] - Kind from the versioned reference vocabulary
/// * [identifier]
/// * [label]
@BuiltValue()
abstract class IctServiceApprovedReferenceDto
    implements
        Built<
          IctServiceApprovedReferenceDto,
          IctServiceApprovedReferenceDtoBuilder
        > {
  /// Kind from the versioned reference vocabulary
  @BuiltValueField(wireName: r'kind')
  num get kind;

  @BuiltValueField(wireName: r'identifier')
  String get identifier;

  @BuiltValueField(wireName: r'label')
  String? get label;

  IctServiceApprovedReferenceDto._();

  factory IctServiceApprovedReferenceDto([
    void updates(IctServiceApprovedReferenceDtoBuilder b),
  ]) = _$IctServiceApprovedReferenceDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(IctServiceApprovedReferenceDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<IctServiceApprovedReferenceDto> get serializer =>
      _$IctServiceApprovedReferenceDtoSerializer();
}

class _$IctServiceApprovedReferenceDtoSerializer
    implements PrimitiveSerializer<IctServiceApprovedReferenceDto> {
  @override
  final Iterable<Type> types = const [
    IctServiceApprovedReferenceDto,
    _$IctServiceApprovedReferenceDto,
  ];

  @override
  final String wireName = r'IctServiceApprovedReferenceDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    IctServiceApprovedReferenceDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(num),
    );
    yield r'identifier';
    yield serializers.serialize(
      object.identifier,
      specifiedType: const FullType(String),
    );
    if (object.label != null) {
      yield r'label';
      yield serializers.serialize(
        object.label,
        specifiedType: const FullType.nullable(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    IctServiceApprovedReferenceDto object, {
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
    required IctServiceApprovedReferenceDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'kind':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.kind = valueDes;
          break;
        case r'identifier':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.identifier = valueDes;
          break;
        case r'label':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.label = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  IctServiceApprovedReferenceDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = IctServiceApprovedReferenceDtoBuilder();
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
