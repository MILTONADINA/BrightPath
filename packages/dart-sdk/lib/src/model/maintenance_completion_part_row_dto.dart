//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'maintenance_completion_part_row_dto.g.dart';

/// MaintenanceCompletionPartRowDto
///
/// Properties:
/// * [part_]
/// * [partRef]
/// * [quantity] - Exact decimal string
/// * [unit]
@BuiltValue()
abstract class MaintenanceCompletionPartRowDto
    implements
        Built<
          MaintenanceCompletionPartRowDto,
          MaintenanceCompletionPartRowDtoBuilder
        > {
  @BuiltValueField(wireName: r'part')
  String get part_;

  @BuiltValueField(wireName: r'part_ref')
  String? get partRef;

  /// Exact decimal string
  @BuiltValueField(wireName: r'quantity')
  String get quantity;

  @BuiltValueField(wireName: r'unit')
  String get unit;

  MaintenanceCompletionPartRowDto._();

  factory MaintenanceCompletionPartRowDto([
    void updates(MaintenanceCompletionPartRowDtoBuilder b),
  ]) = _$MaintenanceCompletionPartRowDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(MaintenanceCompletionPartRowDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<MaintenanceCompletionPartRowDto> get serializer =>
      _$MaintenanceCompletionPartRowDtoSerializer();
}

class _$MaintenanceCompletionPartRowDtoSerializer
    implements PrimitiveSerializer<MaintenanceCompletionPartRowDto> {
  @override
  final Iterable<Type> types = const [
    MaintenanceCompletionPartRowDto,
    _$MaintenanceCompletionPartRowDto,
  ];

  @override
  final String wireName = r'MaintenanceCompletionPartRowDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    MaintenanceCompletionPartRowDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'part';
    yield serializers.serialize(
      object.part_,
      specifiedType: const FullType(String),
    );
    yield r'part_ref';
    yield object.partRef == null
        ? null
        : serializers.serialize(
            object.partRef,
            specifiedType: const FullType.nullable(String),
          );
    yield r'quantity';
    yield serializers.serialize(
      object.quantity,
      specifiedType: const FullType(String),
    );
    yield r'unit';
    yield serializers.serialize(
      object.unit,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    MaintenanceCompletionPartRowDto object, {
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
    required MaintenanceCompletionPartRowDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'part':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.part_ = valueDes;
          break;
        case r'part_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.partRef = valueDes;
          break;
        case r'quantity':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.quantity = valueDes;
          break;
        case r'unit':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.unit = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  MaintenanceCompletionPartRowDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = MaintenanceCompletionPartRowDtoBuilder();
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
