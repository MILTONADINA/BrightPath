//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'ict_integration_change_apply_dto.g.dart';

/// IctIntegrationChangeApplyDto
///
/// Properties:
/// * [intentId] - Client intent id (ZERO_OR_ONE)
/// * [version] - Version the caller read (compare-and-set)
@BuiltValue()
abstract class IctIntegrationChangeApplyDto
    implements
        Built<
          IctIntegrationChangeApplyDto,
          IctIntegrationChangeApplyDtoBuilder
        > {
  /// Client intent id (ZERO_OR_ONE)
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Version the caller read (compare-and-set)
  @BuiltValueField(wireName: r'version')
  num get version;

  IctIntegrationChangeApplyDto._();

  factory IctIntegrationChangeApplyDto([
    void updates(IctIntegrationChangeApplyDtoBuilder b),
  ]) = _$IctIntegrationChangeApplyDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(IctIntegrationChangeApplyDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<IctIntegrationChangeApplyDto> get serializer =>
      _$IctIntegrationChangeApplyDtoSerializer();
}

class _$IctIntegrationChangeApplyDtoSerializer
    implements PrimitiveSerializer<IctIntegrationChangeApplyDto> {
  @override
  final Iterable<Type> types = const [
    IctIntegrationChangeApplyDto,
    _$IctIntegrationChangeApplyDto,
  ];

  @override
  final String wireName = r'IctIntegrationChangeApplyDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    IctIntegrationChangeApplyDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    IctIntegrationChangeApplyDto object, {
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
    required IctIntegrationChangeApplyDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.version = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  IctIntegrationChangeApplyDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = IctIntegrationChangeApplyDtoBuilder();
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
