//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/surface_contracts_release_finding_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'surface_contracts_release_error_dto.g.dart';

/// SurfaceContractsReleaseErrorDto
///
/// Properties:
/// * [reason]
/// * [code]
/// * [findings]
@BuiltValue()
abstract class SurfaceContractsReleaseErrorDto
    implements
        Built<
          SurfaceContractsReleaseErrorDto,
          SurfaceContractsReleaseErrorDtoBuilder
        > {
  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'code')
  String get code;

  @BuiltValueField(wireName: r'findings')
  BuiltList<SurfaceContractsReleaseFindingDto> get findings;

  SurfaceContractsReleaseErrorDto._();

  factory SurfaceContractsReleaseErrorDto([
    void updates(SurfaceContractsReleaseErrorDtoBuilder b),
  ]) = _$SurfaceContractsReleaseErrorDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SurfaceContractsReleaseErrorDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SurfaceContractsReleaseErrorDto> get serializer =>
      _$SurfaceContractsReleaseErrorDtoSerializer();
}

class _$SurfaceContractsReleaseErrorDtoSerializer
    implements PrimitiveSerializer<SurfaceContractsReleaseErrorDto> {
  @override
  final Iterable<Type> types = const [
    SurfaceContractsReleaseErrorDto,
    _$SurfaceContractsReleaseErrorDto,
  ];

  @override
  final String wireName = r'SurfaceContractsReleaseErrorDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SurfaceContractsReleaseErrorDto object, {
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
    yield r'findings';
    yield serializers.serialize(
      object.findings,
      specifiedType: const FullType(BuiltList, [
        FullType(SurfaceContractsReleaseFindingDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SurfaceContractsReleaseErrorDto object, {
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
    required SurfaceContractsReleaseErrorDtoBuilder result,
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
        case r'findings':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(SurfaceContractsReleaseFindingDto),
                    ]),
                  )
                  as BuiltList<SurfaceContractsReleaseFindingDto>;
          result.findings.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SurfaceContractsReleaseErrorDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SurfaceContractsReleaseErrorDtoBuilder();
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
