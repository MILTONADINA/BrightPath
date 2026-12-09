//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_offline_print_dto.g.dart';

/// LmsOfflinePrintDto
///
/// Properties:
/// * [intentId]
/// * [organizationId]
/// * [includePrivateData] - Whether private data is requested in the output
@BuiltValue()
abstract class LmsOfflinePrintDto
    implements Built<LmsOfflinePrintDto, LmsOfflinePrintDtoBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Whether private data is requested in the output
  @BuiltValueField(wireName: r'include_private_data')
  bool get includePrivateData;

  LmsOfflinePrintDto._();

  factory LmsOfflinePrintDto([void updates(LmsOfflinePrintDtoBuilder b)]) =
      _$LmsOfflinePrintDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsOfflinePrintDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsOfflinePrintDto> get serializer =>
      _$LmsOfflinePrintDtoSerializer();
}

class _$LmsOfflinePrintDtoSerializer
    implements PrimitiveSerializer<LmsOfflinePrintDto> {
  @override
  final Iterable<Type> types = const [LmsOfflinePrintDto, _$LmsOfflinePrintDto];

  @override
  final String wireName = r'LmsOfflinePrintDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsOfflinePrintDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'include_private_data';
    yield serializers.serialize(
      object.includePrivateData,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsOfflinePrintDto object, {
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
    required LmsOfflinePrintDtoBuilder result,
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
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'include_private_data':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.includePrivateData = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsOfflinePrintDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsOfflinePrintDtoBuilder();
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
