//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_boundary_resource_safety_dto.g.dart';

/// RecordBoundaryResourceSafetyDto
///
/// Properties:
/// * [kind]
/// * [evidenceRef] - Reference to the evidence the editor holds
/// * [expiresOn] - Day after which the assertion is expired
@BuiltValue()
abstract class RecordBoundaryResourceSafetyDto
    implements
        Built<
          RecordBoundaryResourceSafetyDto,
          RecordBoundaryResourceSafetyDtoBuilder
        > {
  @BuiltValueField(wireName: r'kind')
  String get kind;

  /// Reference to the evidence the editor holds
  @BuiltValueField(wireName: r'evidence_ref')
  String? get evidenceRef;

  /// Day after which the assertion is expired
  @BuiltValueField(wireName: r'expires_on')
  String? get expiresOn;

  RecordBoundaryResourceSafetyDto._();

  factory RecordBoundaryResourceSafetyDto([
    void updates(RecordBoundaryResourceSafetyDtoBuilder b),
  ]) = _$RecordBoundaryResourceSafetyDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordBoundaryResourceSafetyDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordBoundaryResourceSafetyDto> get serializer =>
      _$RecordBoundaryResourceSafetyDtoSerializer();
}

class _$RecordBoundaryResourceSafetyDtoSerializer
    implements PrimitiveSerializer<RecordBoundaryResourceSafetyDto> {
  @override
  final Iterable<Type> types = const [
    RecordBoundaryResourceSafetyDto,
    _$RecordBoundaryResourceSafetyDto,
  ];

  @override
  final String wireName = r'RecordBoundaryResourceSafetyDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordBoundaryResourceSafetyDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(String),
    );
    if (object.evidenceRef != null) {
      yield r'evidence_ref';
      yield serializers.serialize(
        object.evidenceRef,
        specifiedType: const FullType(String),
      );
    }
    if (object.expiresOn != null) {
      yield r'expires_on';
      yield serializers.serialize(
        object.expiresOn,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordBoundaryResourceSafetyDto object, {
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
    required RecordBoundaryResourceSafetyDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.kind = valueDes;
          break;
        case r'evidence_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.evidenceRef = valueDes;
          break;
        case r'expires_on':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.expiresOn = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordBoundaryResourceSafetyDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordBoundaryResourceSafetyDtoBuilder();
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
