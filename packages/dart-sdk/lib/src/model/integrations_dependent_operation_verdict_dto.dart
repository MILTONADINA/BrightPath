//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'integrations_dependent_operation_verdict_dto.g.dart';

/// IntegrationsDependentOperationVerdictDto
///
/// Properties:
/// * [catalogueOperationId]
/// * [admitted]
/// * [reason] - Denial reason
@BuiltValue()
abstract class IntegrationsDependentOperationVerdictDto
    implements
        Built<
          IntegrationsDependentOperationVerdictDto,
          IntegrationsDependentOperationVerdictDtoBuilder
        > {
  @BuiltValueField(wireName: r'catalogue_operation_id')
  String get catalogueOperationId;

  @BuiltValueField(wireName: r'admitted')
  bool get admitted;

  /// Denial reason
  @BuiltValueField(wireName: r'reason')
  String? get reason;

  IntegrationsDependentOperationVerdictDto._();

  factory IntegrationsDependentOperationVerdictDto([
    void updates(IntegrationsDependentOperationVerdictDtoBuilder b),
  ]) = _$IntegrationsDependentOperationVerdictDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(IntegrationsDependentOperationVerdictDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<IntegrationsDependentOperationVerdictDto> get serializer =>
      _$IntegrationsDependentOperationVerdictDtoSerializer();
}

class _$IntegrationsDependentOperationVerdictDtoSerializer
    implements PrimitiveSerializer<IntegrationsDependentOperationVerdictDto> {
  @override
  final Iterable<Type> types = const [
    IntegrationsDependentOperationVerdictDto,
    _$IntegrationsDependentOperationVerdictDto,
  ];

  @override
  final String wireName = r'IntegrationsDependentOperationVerdictDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    IntegrationsDependentOperationVerdictDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'catalogue_operation_id';
    yield serializers.serialize(
      object.catalogueOperationId,
      specifiedType: const FullType(String),
    );
    yield r'admitted';
    yield serializers.serialize(
      object.admitted,
      specifiedType: const FullType(bool),
    );
    yield r'reason';
    yield object.reason == null
        ? null
        : serializers.serialize(
            object.reason,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    IntegrationsDependentOperationVerdictDto object, {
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
    required IntegrationsDependentOperationVerdictDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'catalogue_operation_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.catalogueOperationId = valueDes;
          break;
        case r'admitted':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.admitted = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.reason = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  IntegrationsDependentOperationVerdictDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = IntegrationsDependentOperationVerdictDtoBuilder();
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
