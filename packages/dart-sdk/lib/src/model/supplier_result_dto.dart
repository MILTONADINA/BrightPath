//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'supplier_result_dto.g.dart';

/// SupplierResultDto
///
/// Properties:
/// * [id]
/// * [revision]
@BuiltValue()
abstract class SupplierResultDto
    implements Built<SupplierResultDto, SupplierResultDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'revision')
  num get revision;

  SupplierResultDto._();

  factory SupplierResultDto([void updates(SupplierResultDtoBuilder b)]) =
      _$SupplierResultDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SupplierResultDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SupplierResultDto> get serializer =>
      _$SupplierResultDtoSerializer();
}

class _$SupplierResultDtoSerializer
    implements PrimitiveSerializer<SupplierResultDto> {
  @override
  final Iterable<Type> types = const [SupplierResultDto, _$SupplierResultDto];

  @override
  final String wireName = r'SupplierResultDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SupplierResultDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'revision';
    yield serializers.serialize(
      object.revision,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SupplierResultDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required SupplierResultDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.id = valueDes;
          break;
        case r'revision':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.revision = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SupplierResultDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SupplierResultDtoBuilder();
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
