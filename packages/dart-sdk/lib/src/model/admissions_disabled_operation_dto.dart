//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'admissions_disabled_operation_dto.g.dart';

/// AdmissionsDisabledOperationDto
///
/// Properties:
/// * [intentId] - Client-generated stable intent identifier for replay
@BuiltValue()
abstract class AdmissionsDisabledOperationDto
    implements
        Built<
          AdmissionsDisabledOperationDto,
          AdmissionsDisabledOperationDtoBuilder
        > {
  /// Client-generated stable intent identifier for replay
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  AdmissionsDisabledOperationDto._();

  factory AdmissionsDisabledOperationDto([
    void updates(AdmissionsDisabledOperationDtoBuilder b),
  ]) = _$AdmissionsDisabledOperationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AdmissionsDisabledOperationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AdmissionsDisabledOperationDto> get serializer =>
      _$AdmissionsDisabledOperationDtoSerializer();
}

class _$AdmissionsDisabledOperationDtoSerializer
    implements PrimitiveSerializer<AdmissionsDisabledOperationDto> {
  @override
  final Iterable<Type> types = const [
    AdmissionsDisabledOperationDto,
    _$AdmissionsDisabledOperationDto,
  ];

  @override
  final String wireName = r'AdmissionsDisabledOperationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AdmissionsDisabledOperationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AdmissionsDisabledOperationDto object, {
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
    required AdmissionsDisabledOperationDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AdmissionsDisabledOperationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AdmissionsDisabledOperationDtoBuilder();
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
