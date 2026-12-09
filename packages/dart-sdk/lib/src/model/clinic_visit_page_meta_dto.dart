//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'clinic_visit_page_meta_dto.g.dart';

/// ClinicVisitPageMetaDto
///
/// Properties:
/// * [total]
/// * [page]
/// * [limit]
/// * [hasMore]
/// * [snapshotVersion] - Digest of the exact mutable result snapshot
@BuiltValue()
abstract class ClinicVisitPageMetaDto
    implements Built<ClinicVisitPageMetaDto, ClinicVisitPageMetaDtoBuilder> {
  @BuiltValueField(wireName: r'total')
  num get total;

  @BuiltValueField(wireName: r'page')
  num get page;

  @BuiltValueField(wireName: r'limit')
  num get limit;

  @BuiltValueField(wireName: r'hasMore')
  bool get hasMore;

  /// Digest of the exact mutable result snapshot
  @BuiltValueField(wireName: r'snapshotVersion')
  String get snapshotVersion;

  ClinicVisitPageMetaDto._();

  factory ClinicVisitPageMetaDto([
    void updates(ClinicVisitPageMetaDtoBuilder b),
  ]) = _$ClinicVisitPageMetaDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ClinicVisitPageMetaDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ClinicVisitPageMetaDto> get serializer =>
      _$ClinicVisitPageMetaDtoSerializer();
}

class _$ClinicVisitPageMetaDtoSerializer
    implements PrimitiveSerializer<ClinicVisitPageMetaDto> {
  @override
  final Iterable<Type> types = const [
    ClinicVisitPageMetaDto,
    _$ClinicVisitPageMetaDto,
  ];

  @override
  final String wireName = r'ClinicVisitPageMetaDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ClinicVisitPageMetaDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'total';
    yield serializers.serialize(
      object.total,
      specifiedType: const FullType(num),
    );
    yield r'page';
    yield serializers.serialize(
      object.page,
      specifiedType: const FullType(num),
    );
    yield r'limit';
    yield serializers.serialize(
      object.limit,
      specifiedType: const FullType(num),
    );
    yield r'hasMore';
    yield serializers.serialize(
      object.hasMore,
      specifiedType: const FullType(bool),
    );
    yield r'snapshotVersion';
    yield serializers.serialize(
      object.snapshotVersion,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ClinicVisitPageMetaDto object, {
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
    required ClinicVisitPageMetaDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'total':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.total = valueDes;
          break;
        case r'page':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.page = valueDes;
          break;
        case r'limit':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.limit = valueDes;
          break;
        case r'hasMore':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.hasMore = valueDes;
          break;
        case r'snapshotVersion':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.snapshotVersion = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ClinicVisitPageMetaDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ClinicVisitPageMetaDtoBuilder();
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
