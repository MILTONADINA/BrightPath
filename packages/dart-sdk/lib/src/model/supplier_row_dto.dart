//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'supplier_row_dto.g.dart';

/// SupplierRowDto
///
/// Properties:
/// * [id]
/// * [revision]
/// * [name]
/// * [taxId]
/// * [paymentTerms]
/// * [reason]
/// * [status]
/// * [canApprove]
/// * [currentName]
@BuiltValue()
abstract class SupplierRowDto
    implements Built<SupplierRowDto, SupplierRowDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'revision')
  num get revision;

  @BuiltValueField(wireName: r'name')
  String get name;

  @BuiltValueField(wireName: r'tax_id')
  String get taxId;

  @BuiltValueField(wireName: r'payment_terms')
  String get paymentTerms;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'status')
  String get status;

  @BuiltValueField(wireName: r'canApprove')
  bool get canApprove;

  @BuiltValueField(wireName: r'current_name')
  String? get currentName;

  SupplierRowDto._();

  factory SupplierRowDto([void updates(SupplierRowDtoBuilder b)]) =
      _$SupplierRowDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SupplierRowDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SupplierRowDto> get serializer =>
      _$SupplierRowDtoSerializer();
}

class _$SupplierRowDtoSerializer
    implements PrimitiveSerializer<SupplierRowDto> {
  @override
  final Iterable<Type> types = const [SupplierRowDto, _$SupplierRowDto];

  @override
  final String wireName = r'SupplierRowDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SupplierRowDto object, {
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
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    yield r'tax_id';
    yield serializers.serialize(
      object.taxId,
      specifiedType: const FullType(String),
    );
    yield r'payment_terms';
    yield serializers.serialize(
      object.paymentTerms,
      specifiedType: const FullType(String),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(String),
    );
    yield r'canApprove';
    yield serializers.serialize(
      object.canApprove,
      specifiedType: const FullType(bool),
    );
    if (object.currentName != null) {
      yield r'current_name';
      yield serializers.serialize(
        object.currentName,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    SupplierRowDto object, {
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
    required SupplierRowDtoBuilder result,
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
        case r'name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.name = valueDes;
          break;
        case r'tax_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.taxId = valueDes;
          break;
        case r'payment_terms':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.paymentTerms = valueDes;
          break;
        case r'reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reason = valueDes;
          break;
        case r'status':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.status = valueDes;
          break;
        case r'canApprove':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.canApprove = valueDes;
          break;
        case r'current_name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.currentName = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SupplierRowDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SupplierRowDtoBuilder();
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
